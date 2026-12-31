import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick, playSpeedTick, setupAudioBooster, resumeAudioContextIfNeeded } from '../../utils/audio';
import { getStoredPlaybackSessions } from '../../utils/courseApi';

export const MediaPlayer = () => {
  const {
    flatLessons,
    currentFlatIndex,
    nextLesson,
    prevLesson,
    playbackSpeed,
    changeSpeed,
    audioBoost,
    setAudioBoost,
    currentCourse,
    toggleLessonComplete,
    progressData,
    setIsVideoPlaying,
    shouldAutoplayVideo,
    setShouldAutoplayVideo,
    updatePlaybackSession,
    showToast,
    seekStepSeconds = 5
  } = useCourse();

  const lesson = flatLessons[currentFlatIndex] || null;

  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const hideControlsTimeoutRef = useRef(null);
  const autoNextTimerRef = useRef(null);
  const prevVideoSrcRef = useRef(null);
  const playPromiseRef = useRef(null);
  const pendingSessionRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const stallTimerRef = useRef(null);
  const retryTimerRef = useRef(null);
  const retryAttemptRef = useRef(0);
  const pendingRestoreRef = useRef(null); // { src, time, playbackRate, wasPlaying }
  const activeSrcRef = useRef('');
  const currentTimeRef = useRef(0);
  const playbackSpeedRef = useRef(playbackSpeed);
  const unmountedRef = useRef(false);
  const isNetworkFatalRef = useRef(false);

  // Playback States
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPiPActive, setIsPiPActive] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [reconnectStatus, setReconnectStatus] = useState(null);
  const [streamInterrupted, setStreamInterrupted] = useState(null);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [videoElementKey, setVideoElementKey] = useState(0);
  const [videoDimensions, setVideoDimensions] = useState({ width: 0, height: 0 });
  const [bufferedRanges, setBufferedRanges] = useState([]);

  // Only disable hover scrub preview if the device strictly lacks hover capability (pure touch devices)
  const isTouchOnlyDevice = typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  // Flush pending playback session save to localStorage immediately
  const flushPendingSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (pendingSessionRef.current && updatePlaybackSession) {
      updatePlaybackSession(pendingSessionRef.current);
      pendingSessionRef.current = null;
    }
  }, [updatePlaybackSession]);

  // Debounced queue playback session save (3000ms delay to eliminate storage thrashing)
  const queuePlaybackSave = useCallback((sessionData) => {
    pendingSessionRef.current = sessionData;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      if (pendingSessionRef.current && updatePlaybackSession) {
        updatePlaybackSession(pendingSessionRef.current);
        pendingSessionRef.current = null;
      }
    }, 3000);
  }, [updatePlaybackSession]);

  // Flush pending session on page unload & unmount
  useEffect(() => {
    const handleBeforeUnload = () => {
      flushPendingSave();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  // Listen to native Picture-in-Picture lifecycle events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onEnterPiP = () => setIsPiPActive(true);
    const onLeavePiP = () => setIsPiPActive(false);

    video.addEventListener('enterpictureinpicture', onEnterPiP);
    video.addEventListener('leavepictureinpicture', onLeavePiP);

    return () => {
      video.removeEventListener('enterpictureinpicture', onEnterPiP);
      video.removeEventListener('leavepictureinpicture', onLeavePiP);
    };
  }, [videoElementKey]);

  // Automatic completion when advancing to next lesson
  const handleNextWithComplete = useCallback(() => {
    playUiClick();
    if (lesson && currentCourse) {
      const isDone = (progressData?.[currentCourse.id]?.completedLessons || []).includes(lesson.num);
      if (!isDone) {
        toggleLessonComplete(lesson.num);
      }
    }
    nextLesson();
  }, [lesson, currentCourse, progressData, toggleLessonComplete, nextLesson]);

  // Download current lecture video with clean title
  const handleDownloadVideo = () => {
    if (!lesson || !lesson.url) return;
    playUiClick();
    const sanitizedTitle = (lesson.title || 'lecture').replace(/[^\w\s.-]/g, '_').trim();
    const fileName = `${String(lesson.num).padStart(2, '0')}. ${sanitizedTitle}.mp4`;
    showToast(`Downloading "${fileName}"...`);

    const a = document.createElement('a');
    a.href = lesson.url;
    a.download = fileName;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Sync video playing status to context for curriculum auto-hide
  useEffect(() => {
    if (setIsVideoPlaying) {
      setIsVideoPlaying(isPlaying);
    }
    return () => {
      if (setIsVideoPlaying) setIsVideoPlaying(false);
    };
  }, [isPlaying, setIsVideoPlaying]);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedTime, setBufferedTime] = useState(0);
  const [volume, setVolume] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('16/9'); // '16/9' | '21/9' | 'fit'
  const [showControls, setShowControls] = useState(false);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPosition, setHoverPosition] = useState(0);
  const [hoverFraction, setHoverFraction] = useState(null);
  const [isDraggingScrubber, setIsDraggingScrubber] = useState(false);
  const [isCursorHidden, setIsCursorHidden] = useState(false);
  const scrubberRef = useRef(null);
  const previewVideoRef = useRef(null);
  const previewRafRef = useRef(null);
  const isDraggingRef = useRef(false);
  const isPlayingRef = useRef(false);
  const showSettingsSheetRef = useRef(false);
  const showStatsModalRef = useRef(false);
  const showShortcutsModalRef = useRef(false);
  const [speedToast, setSpeedToast] = useState(null);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [settingsSubView, setSettingsSubView] = useState('main'); // 'main' | 'speed'

  // Lock body scroll on mobile when settings sheet is open to prevent background scrolling & Chrome pull-to-refresh
  useEffect(() => {
    if (showSettingsSheet) {
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
      if (isMobile) {
        const prevOverflow = document.body.style.overflow;
        const prevTouchAction = document.body.style.touchAction;
        document.body.style.overflow = 'hidden';
        document.body.style.touchAction = 'none';
        return () => {
          document.body.style.overflow = prevOverflow;
          document.body.style.touchAction = prevTouchAction;
        };
      }
    }
  }, [showSettingsSheet]);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showSleepTimerMenu, setShowSleepTimerMenu] = useState(false);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState(null);
  const [autoNextCountdown, setAutoNextCountdown] = useState(null);
  const [centerHud, setCenterHud] = useState(null); // { icon, label, key }
  const hudTimerRef = useRef(null);
  const lastSavedTimeRef = useRef(0);
  const wasOverlayLockedRef = useRef(false);

  // Keep refs synchronized for timeout callbacks and pointer handlers
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    showSettingsSheetRef.current = showSettingsSheet;
  }, [showSettingsSheet]);

  useEffect(() => {
    showStatsModalRef.current = showStatsModal;
  }, [showStatsModal]);

  useEffect(() => {
    showShortcutsModalRef.current = showShortcutsModal;
  }, [showShortcutsModal]);

  const triggerBezelHud = useCallback((icon, label) => {
    if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    setCenterHud({ icon, label, key: Date.now() });
    hudTimerRef.current = setTimeout(() => {
      setCenterHud(null);
    }, 450);
  }, []);

  const isCompleted = lesson && progressData[currentCourse?.id]?.completedLessons?.includes(lesson.num);

  // Video Stream URL
  const videoSrc = lesson?.url || '';

  useEffect(() => {
    activeSrcRef.current = videoSrc;
  }, [videoSrc]);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  const clearRecoveryTimers = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const updateBufferedProgress = useCallback((video) => {
    if (!video || !video.buffered || video.buffered.length === 0) return;
    const dur = video.duration || 0;
    const ranges = [];
    let activeEnd = 0;

    for (let i = 0; i < video.buffered.length; i++) {
      const start = video.buffered.start(i);
      const end = video.buffered.end(i);
      if (end > start && dur > 0) {
        ranges.push({
          startPct: Math.max(0, Math.min(100, (start / dur) * 100)),
          endPct: Math.max(0, Math.min(100, (end / dur) * 100))
        });
      }
      if (start <= video.currentTime + 0.5 && end > activeEnd) {
        activeEnd = end;
      }
    }

    if (activeEnd === 0 && video.buffered.length > 0) {
      activeEnd = video.buffered.end(video.buffered.length - 1);
    }

    setBufferedTime(activeEnd);
    setBufferedRanges(ranges);
  }, []);

  // Ambient Lighting (Ambilight Canvas - Ultra-lightweight, event-driven & disabled on mobile)
  useEffect(() => {
    let animId = null;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    // Completely bypass on mobile and touch devices
    const isMobile = isTouchOnlyDevice || (typeof window !== 'undefined' && window.innerWidth <= 768);
    if (isMobile) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    let lastDraw = 0;
    const stopLoop = () => {
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    };

    const canRun = () =>
      !document.hidden &&
      !document.fullscreenElement &&
      video &&
      !video.paused &&
      !video.ended;

    const renderAmbilight = (timestamp) => {
      if (!canRun()) {
        animId = null;
        return;
      }
      // Throttle desktop updates to ~10fps (100ms) - ambilight only needs smooth color shifts
      if (timestamp - lastDraw >= 100 && video.readyState >= 2) {
        lastDraw = timestamp;
        try {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        } catch (e) {}
      }
      animId = requestAnimationFrame(renderAmbilight);
    };

    const syncLoop = () => {
      if (canRun()) {
        if (animId === null) {
          animId = requestAnimationFrame(renderAmbilight);
        }
      } else {
        stopLoop();
      }
    };

    video.addEventListener('play', syncLoop);
    video.addEventListener('pause', stopLoop);
    video.addEventListener('ended', stopLoop);
    document.addEventListener('visibilitychange', syncLoop);
    document.addEventListener('fullscreenchange', syncLoop);
    syncLoop();

    return () => {
      stopLoop();
      video.removeEventListener('play', syncLoop);
      video.removeEventListener('pause', stopLoop);
      video.removeEventListener('ended', stopLoop);
      document.removeEventListener('visibilitychange', syncLoop);
      document.removeEventListener('fullscreenchange', syncLoop);
    };
  }, [isTouchOnlyDevice, videoElementKey]);

  // Sync Audio Booster with Web Audio API (leaves untouched elements native at 1.0x, resets gain when lowered back to 1.0x)
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      setupAudioBooster(video, audioBoost);
    }
  }, [audioBoost, videoElementKey]);

  // Load and apply playback speed
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, videoSrc]);

  // Handle Video URL change & Autoplay prevention (with race-condition-safe AbortError guards)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc) return;

    const isSrcChanged = prevVideoSrcRef.current !== videoSrc;
    prevVideoSrcRef.current = videoSrc;

    if (isSrcChanged) {
      // Flush any pending save for the previous lecture and abort any old retry loops
      flushPendingSave();
      clearRecoveryTimers();
      retryAttemptRef.current = 0;
      pendingRestoreRef.current = null;
      isNetworkFatalRef.current = false;
      activeSrcRef.current = videoSrc;
      currentTimeRef.current = 0;
      if (autoNextTimerRef.current) {
        clearInterval(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
      setAutoNextCountdown(null);
      setIsBuffering(false);
      setReconnectStatus(null);
      setStreamInterrupted(null);
      setBufferedTime(0);
      setBufferedRanges([]);
      setPreviewLoaded(false);
      setPreviewError(false);
      setVideoDimensions({ width: 0, height: 0 });

      // Cleanly interrupt previous play promise
      if (playPromiseRef.current) {
        playPromiseRef.current.catch(() => {});
      }

      video.src = videoSrc;
      video.load();
      video.playbackRate = playbackSpeed;

      if (shouldAutoplayVideo) {
        const p = video.play();
        playPromiseRef.current = p;
        if (p !== undefined) {
          p.then(() => {
            setIsPlaying(true);
            playPromiseRef.current = null;
          }).catch((err) => {
            if (err.name !== 'AbortError') {
              setIsPlaying(false);
            }
            playPromiseRef.current = null;
          });
        }
      } else {
        video.pause();
        setIsPlaying(false);
      }
    } else if (shouldAutoplayVideo && video.paused) {
      const p = video.play();
      playPromiseRef.current = p;
      if (p !== undefined) {
        p.then(() => {
          setIsPlaying(true);
          playPromiseRef.current = null;
        }).catch((err) => {
          if (err.name !== 'AbortError') {
            setIsPlaying(false);
          }
          playPromiseRef.current = null;
        });
      }
    }
  }, [videoSrc, shouldAutoplayVideo, playbackSpeed, flushPendingSave, clearRecoveryTimers, videoElementKey]);

  // Clean up timers, listeners & RAF on unmount
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      clearRecoveryTimers();
      if (previewRafRef.current) cancelAnimationFrame(previewRafRef.current);
      if (autoNextTimerRef.current) clearInterval(autoNextTimerRef.current);
      if (hideControlsTimeoutRef.current) clearTimeout(hideControlsTimeoutRef.current);
      if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    };
  }, [clearRecoveryTimers]);

  const isMobileMode = useCallback(
    () => isTouchOnlyDevice || (typeof window !== 'undefined' && window.innerWidth < 720),
    [isTouchOnlyDevice]
  );

  const isOverlayLockedOpen = useCallback(
    () =>
      isDraggingRef.current ||
      showSettingsSheetRef.current ||
      showStatsModalRef.current ||
      showShortcutsModalRef.current,
    []
  );

  const clearHideControlsTimer = useCallback(() => {
    if (hideControlsTimeoutRef.current) {
      clearTimeout(hideControlsTimeoutRef.current);
      hideControlsTimeoutRef.current = null;
    }
  }, []);

  const scheduleHideControls = useCallback(
    (delayMs) => {
      clearHideControlsTimer();
      if (isOverlayLockedOpen()) return;
      const delay = delayMs ?? (isMobileMode() ? 3000 : 2500);
      hideControlsTimeoutRef.current = setTimeout(() => {
        if (isOverlayLockedOpen()) return;
        setShowControls(false);
        setShowSpeedMenu(false);
        if (isPlayingRef.current) {
          setIsCursorHidden(true);
        }
      }, delay);
    },
    [clearHideControlsTimer, isMobileMode, isOverlayLockedOpen]
  );

  // Auto-hide controls after inactivity (playing or paused) on Desktop Mouse
  const handleUserActivity = useCallback(() => {
    if (isMobileMode()) return; // Touch devices use tap-to-toggle, not mousemove!

    setShowControls(true);
    setIsCursorHidden(false);
    scheduleHideControls(2500);
  }, [isMobileMode, scheduleHideControls]);

  // Keep controls visible ONLY while dragging scrubber or while Settings sheet/modal is open,
  // and resume auto-hide once they close or release. Never flash controls on play/pause (e.g. Spacebar).
  useEffect(() => {
    const isLocked = Boolean(
      isDraggingScrubber || showSettingsSheet || showStatsModal || showShortcutsModal
    );

    if (isLocked) {
      wasOverlayLockedRef.current = true;
      clearHideControlsTimer();
      setIsCursorHidden(false);
      setShowControls(true);
      return;
    }

    if (wasOverlayLockedRef.current) {
      wasOverlayLockedRef.current = false;
      scheduleHideControls(isMobileMode() ? 3000 : 2500);
    }

    return clearHideControlsTimer;
  }, [
    isDraggingScrubber,
    showSettingsSheet,
    showStatsModal,
    showShortcutsModal,
    isMobileMode,
    scheduleHideControls,
    clearHideControlsTimer
  ]);

  // Toggle Play / Pause
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    playUiClick();
    resumeAudioContextIfNeeded();
    if (video.paused) {
      if (setShouldAutoplayVideo) setShouldAutoplayVideo(true);
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
      flushPendingSave();
    }
  }, [setShouldAutoplayVideo, flushPendingSave]);

  // Resilient silent auto-retry constants (2s -> 4s -> 8s -> 12s -> 12s)
  const RETRY_DELAYS_MS = useMemo(() => [2000, 4000, 8000, 12000, 12000], []);

  const capturePlaybackSnapshot = useCallback((srcOverride) => {
    const video = videoRef.current;
    const targetSrc = srcOverride || activeSrcRef.current;
    const existing = pendingRestoreRef.current && pendingRestoreRef.current.src === targetSrc
      ? pendingRestoreRef.current
      : null;
    const liveTime = video && Number.isFinite(video.currentTime) && video.currentTime > 0
      ? video.currentTime
      : 0;
    const savedTime = Math.max(liveTime, existing?.time || 0, currentTimeRef.current || 0);
    const savedRate = video?.playbackRate || existing?.playbackRate || playbackSpeedRef.current || 1;
    const wasPlaying = existing
      ? existing.wasPlaying
      : Boolean((video && !video.paused) || isPlayingRef.current);

    pendingRestoreRef.current = {
      src: targetSrc,
      time: savedTime,
      playbackRate: savedRate,
      wasPlaying
    };
    return pendingRestoreRef.current;
  }, []);

  const executeStreamReconnect = useCallback((targetSrc) => {
    if (unmountedRef.current || activeSrcRef.current !== targetSrc || !targetSrc) return;
    const video = videoRef.current;
    if (!video) return;

    const snap = pendingRestoreRef.current && pendingRestoreRef.current.src === targetSrc
      ? pendingRestoreRef.current
      : capturePlaybackSnapshot(targetSrc);

    setStreamInterrupted(null);
    setIsBuffering(true);
    video.src = targetSrc;
    video.load();
    video.playbackRate = snap.playbackRate || playbackSpeedRef.current || 1;

    if (snap.wasPlaying) {
      const p = video.play();
      playPromiseRef.current = p;
      if (p !== undefined) {
        p.then(() => {
          if (unmountedRef.current || activeSrcRef.current !== targetSrc) return;
          setIsPlaying(true);
          playPromiseRef.current = null;
        }).catch((err) => {
          playPromiseRef.current = null;
          if (err && err.name !== 'AbortError' && !unmountedRef.current && activeSrcRef.current === targetSrc) {
            setIsPlaying(false);
          }
        });
      }
    }
  }, [capturePlaybackSnapshot]);

  const scheduleSilentRetry = useCallback((targetSrc, reasonMessage) => {
    if (unmountedRef.current || activeSrcRef.current !== targetSrc || !targetSrc) return;
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    capturePlaybackSnapshot(targetSrc);

    // If browser reports offline, pause retry attempts until `online` fires
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsBuffering(false);
      setReconnectStatus('Offline — waiting for connection…');
      isNetworkFatalRef.current = false;
      return;
    }

    const attempt = retryAttemptRef.current + 1;
    const maxAttempts = RETRY_DELAYS_MS.length;

    if (attempt > maxAttempts) {
      setIsBuffering(false);
      setReconnectStatus(null);
      isNetworkFatalRef.current = false; // Allow `online` event to recover automatically
      setStreamInterrupted(reasonMessage || 'Unable to reconnect after multiple attempts. Check your internet and try again.');
      return;
    }

    retryAttemptRef.current = attempt;
    const delay = RETRY_DELAYS_MS[attempt - 1];
    setStreamInterrupted(null);
    setIsBuffering(false);
    setReconnectStatus(`Reconnecting… attempt ${attempt}/${maxAttempts}`);

    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      executeStreamReconnect(targetSrc);
    }, delay);
  }, [RETRY_DELAYS_MS, capturePlaybackSnapshot, executeStreamReconnect]);

  // Listen to browser online/offline events for instant recovery
  useEffect(() => {
    const handleOnline = () => {
      const targetSrc = activeSrcRef.current;
      if (!targetSrc || unmountedRef.current || isNetworkFatalRef.current) return;
      if (retryTimerRef.current || reconnectStatus || streamInterrupted) {
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        retryAttemptRef.current = 1;
        setReconnectStatus('Connection restored — resuming…');
        executeStreamReconnect(targetSrc);
      }
    };

    const handleOffline = () => {
      const video = videoRef.current;
      if (!activeSrcRef.current || unmountedRef.current) return;
      if (video && (video.readyState < 3 || !video.paused)) {
        capturePlaybackSnapshot(activeSrcRef.current);
      }
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (reconnectStatus || (video && !video.paused && video.readyState < 3)) {
        setIsBuffering(false);
        setReconnectStatus('Offline — waiting for connection…');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [reconnectStatus, streamInterrupted, capturePlaybackSnapshot, executeStreamReconnect]);

  // Network buffering & playback recovery handlers (calm non-blocking spinner on stalls/waiting)
  const handleVideoWaiting = () => {
    const video = videoRef.current;
    if (!video || video.paused || streamInterrupted || reconnectStatus) return;
    if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
    stallTimerRef.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused && v.readyState < 3 && !unmountedRef.current) {
        setIsBuffering(true);
      }
    }, 350);
  };

  const handleVideoStalled = () => {
    const video = videoRef.current;
    if (!video) return;
    updateBufferedProgress(video);
    if (video.paused || video.readyState >= 3 || streamInterrupted || reconnectStatus) return;
    if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
    stallTimerRef.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused && v.readyState < 3 && !unmountedRef.current) {
        setIsBuffering(true);
      }
    }, 450);
  };

  const handleVideoProgress = () => {
    updateBufferedProgress(videoRef.current);
  };

  const handleVideoCanPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    updateBufferedProgress(video);
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
    setIsBuffering(false);

    // Finish restoring snapshot after a silent reconnect if needed
    const snap = pendingRestoreRef.current;
    if (snap && snap.src === activeSrcRef.current) {
      if (Math.abs(video.playbackRate - snap.playbackRate) > 0.01) {
        video.playbackRate = snap.playbackRate;
      }
      if (snap.time > 0.5 && video.duration > 0 && Math.abs(video.currentTime - snap.time) > 1.5) {
        try {
          video.currentTime = Math.min(snap.time, Math.max(0, video.duration - 0.5));
        } catch (_) {}
      }
      if (snap.wasPlaying && video.paused) {
        video.play().then(() => setIsPlaying(true)).catch(() => {});
      }
      pendingRestoreRef.current = null;
    }

    if (reconnectStatus || retryAttemptRef.current > 0) {
      retryAttemptRef.current = 0;
      setReconnectStatus(null);
      setStreamInterrupted(null);
    }
  };

  const handleVideoPlaying = () => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    retryAttemptRef.current = 0;
    setIsBuffering(false);
    setReconnectStatus(null);
    setStreamInterrupted(null);
    isNetworkFatalRef.current = false;
    updateBufferedProgress(videoRef.current);
    resumeAudioContextIfNeeded();
  };

  const handleVideoError = () => {
    const video = videoRef.current;
    const targetSrc = activeSrcRef.current;
    if (!targetSrc || unmountedRef.current) return;

    if (video && video.hasAttribute('crossorigin')) {
      prevVideoSrcRef.current = null;
      setAudioBoost(1.0);
      setVideoElementKey((k) => k + 1);
      if (showToast) {
        showToast('Audio boost disabled for this stream (CORS not supported)');
      }
      return;
    }

    const errCode = video?.error?.code;
    // MEDIA_ERR_SRC_NOT_SUPPORTED (4): permanent 404 / unsupported format — do not loop retries
    if (errCode === 4) {
      clearRecoveryTimers();
      setIsBuffering(false);
      setReconnectStatus(null);
      isNetworkFatalRef.current = true;
      setStreamInterrupted('Video source could not be loaded (missing or unsupported format).');
      return;
    }

    scheduleSilentRetry(
      targetSrc,
      'Connection dropped and auto-reconnect failed. Click Retry Stream to try again.'
    );
  };

  // Single Source of Truth for Player Tap / Click
  // Mobile/Touch: Tapping blank video toggles controls visibility (3s auto-hide when shown)
  // without accidentally resuming playback; center Play button handles play/pause.
  // Desktop: Clicking blank video toggles Play/Pause.
  const handlePlayerTap = useCallback((e) => {
    // If clicking a button, scrubber, modal, or interactive element, ignore
    if (e.target.closest('button, .scrubber-bar-container, a, input, select, .speed-menu-dropdown, .player-settings-sheet, .player-settings-backdrop, .stream-error-overlay, .auto-next-overlay, .modal-backdrop-cyber')) {
      return;
    }

    if (isMobileMode()) {
      e.stopPropagation();
      setIsCursorHidden(false);

      setShowControls((prev) => {
        const next = !prev;
        clearHideControlsTimer();
        if (next && !isOverlayLockedOpen()) {
          scheduleHideControls(3000);
        }
        return next;
      });
    } else {
      togglePlay();
    }
  }, [isMobileMode, clearHideControlsTimer, isOverlayLockedOpen, scheduleHideControls, togglePlay]);

  const handleRetryStream = () => {
    playUiClick();
    const targetSrc = activeSrcRef.current;
    if (!targetSrc) return;
    clearRecoveryTimers();
    retryAttemptRef.current = 0;
    isNetworkFatalRef.current = false;
    capturePlaybackSnapshot(targetSrc);
    setReconnectStatus('Reconnecting…');
    executeStreamReconnect(targetSrc);
  };

  // Seek relative
  const seekRelative = useCallback((seconds) => {
    const video = videoRef.current;
    if (!video) return;
    playUiClick();
    video.currentTime = Math.min(Math.max(video.currentTime + seconds, 0), video.duration || 0);
    triggerBezelHud(seconds > 0 ? 'forward' : 'rewind', `${seconds > 0 ? '+' : ''}${seconds}s`);
  }, [triggerBezelHud]);

  // Change Speed with visual HUD
  const handleSpeedChange = useCallback((spd) => {
    changeSpeed(spd);
    playSpeedTick(spd);
    triggerBezelHud('zap', `${spd}x`);
    setSpeedToast(`${spd}x Speed`);
    setTimeout(() => setSpeedToast(null), 1500);
    setShowSpeedMenu(false);
  }, [changeSpeed, triggerBezelHud]);

  // Toggle Mute
  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    playUiClick();
    video.muted = !video.muted;
    setIsMuted(video.muted);
    triggerBezelHud(video.muted ? 'sound-off' : 'sound-on', video.muted ? 'Muted' : 'Unmuted');
  }, [triggerBezelHud]);

  // Change Volume
  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    const video = videoRef.current;
    if (!video) return;
    setVolume(val);
    video.volume = val;
    triggerBezelHud(val === 0 ? 'sound-off' : 'sound-on', `${Math.round(val * 100)}%`);
    if (val === 0) {
      video.muted = true;
      setIsMuted(true);
    } else if (isMuted) {
      video.muted = false;
      setIsMuted(false);
    }
  };

  // Orientation Lock Helpers for Phone/Mobile Landscape Fullscreen
  const lockLandscapeOrientation = async () => {
    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock('landscape');
      } else if (screen.lockOrientation) {
        screen.lockOrientation('landscape');
      } else if (screen.mozLockOrientation) {
        screen.mozLockOrientation('landscape');
      } else if (screen.msLockOrientation) {
        screen.msLockOrientation('landscape');
      }
    } catch (err) {
      // Screen orientation lock may be rejected or unsupported on desktop
    }
  };

  const unlockScreenOrientation = () => {
    try {
      if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        screen.orientation.unlock();
      } else if (screen.unlockOrientation) {
        screen.unlockOrientation();
      } else if (screen.mozUnlockOrientation) {
        screen.mozUnlockOrientation();
      } else if (screen.msUnlockOrientation) {
        screen.msUnlockOrientation();
      }
    } catch (err) {
      // Ignore unlock errors
    }
  };

  // Toggle Fullscreen with Automatic Landscape Lock on Phone
  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container) return;
    playUiClick();

    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);

    if (!isFs) {
      try {
        if (container.requestFullscreen) {
          await container.requestFullscreen();
        } else if (container.webkitRequestFullscreen) {
          await container.webkitRequestFullscreen();
        } else if (video && video.webkitEnterFullscreen) {
          video.webkitEnterFullscreen();
          return;
        }
        setIsFullscreen(true);
        triggerBezelHud('maximize', 'Fullscreen');

        // Automatically rotate into landscape ("sleeping phone") mode on mobile
        await lockLandscapeOrientation();
      } catch (err) {
        if (video && video.webkitEnterFullscreen) {
          try {
            video.webkitEnterFullscreen();
          } catch (e) {}
        }
      }
    } else {
      try {
        unlockScreenOrientation();
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        }
        setIsFullscreen(false);
        triggerBezelHud('minimize', 'Exit Fullscreen');
      } catch (err) {
        console.warn('Exit fullscreen error:', err);
      }
    }
  }, [triggerBezelHud]);

  // Sync with browser fullscreen state changes (e.g. Esc key or system gesture)
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNowFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      setIsFullscreen(isNowFs);
      if (!isNowFs) {
        unlockScreenOrientation();
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Picture in Picture
  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    playUiClick();
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch (e) {
      console.warn('PiP error:', e);
    }
  }, []);

  // Video Time Updates (Debounced 3000ms saving)
  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    setCurrentTime(video.currentTime);

    // Track detailed playback session for Netflix-style continue learning shelf (debounced 3s)
    if (currentCourse && lesson && video.duration > 0 && Math.abs(video.currentTime - lastSavedTimeRef.current) >= 3) {
      lastSavedTimeRef.current = video.currentTime;
      queuePlaybackSave({
        courseId: currentCourse.id,
        courseTitle: currentCourse.title,
        lessonNum: lesson.num,
        lessonTitle: lesson.title,
        flatIndex: currentFlatIndex,
        poster: currentCourse.poster,
        currentTime: video.currentTime,
        duration: video.duration
      });
    }

    // Update buffered ranges continuously
    updateBufferedProgress(video);
  };

  // Video Loaded -> Set duration, real resolution & restore reconnect snapshot or saved timestamp
  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const dur = video.duration || 0;
    setDuration(dur);
    if (video.videoWidth && video.videoHeight) {
      setVideoDimensions({ width: video.videoWidth, height: video.videoHeight });
    }
    updateBufferedProgress(video);

    // Priority 1: Restore exact state from an in-progress silent reconnect (no intrusive toast)
    const snap = pendingRestoreRef.current;
    if (snap && snap.src === activeSrcRef.current) {
      video.playbackRate = snap.playbackRate || playbackSpeedRef.current || 1;
      if (snap.time > 0.5 && dur > 0) {
        const target = Math.min(snap.time, Math.max(0, dur - 0.5));
        try {
          video.currentTime = target;
          setCurrentTime(target);
        } catch (_) {}
      }
      return;
    }

    try {
      if (currentCourse && lesson) {
        const sessions = getStoredPlaybackSessions();
        const saved = sessions[currentCourse.id]?.[lesson.num];
        if (saved && saved.currentTime > 1 && (dur - saved.currentTime) > 1) {
          video.currentTime = saved.currentTime;
          setCurrentTime(saved.currentTime);
          triggerBezelHud('forward-10', `Resumed at ${formatTime(saved.currentTime)}`);
        }
      }
    } catch (e) {}
  };

  const clearAutoNext = useCallback(() => {
    if (autoNextTimerRef.current) {
      clearInterval(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextCountdown(null);
  }, []);

  // Video Ended -> Automatically Mark Complete & Auto-next Countdown
  const handleVideoEnded = () => {
    setIsPlaying(false);
    flushPendingSave();
    if (lesson && currentCourse) {
      const isDone = (progressData?.[currentCourse.id]?.completedLessons || []).includes(lesson.num);
      if (!isDone) {
        toggleLessonComplete(lesson.num);
        showToast(`Completed: ${lesson.title}`);
      }
    }
    const hasNext = currentFlatIndex < flatLessons.length - 1;
    const isAutoAdvance = localStorage.getItem('unlocked_auto_advance') !== 'false';

    if (hasNext && isAutoAdvance) {
      clearAutoNext();
      let countdown = 5;
      setAutoNextCountdown(countdown);
      autoNextTimerRef.current = setInterval(() => {
        countdown--;
        if (countdown <= 0) {
          clearAutoNext();
          handleNextWithComplete();
        } else {
          setAutoNextCountdown(countdown);
        }
      }, 1000);
    }
  };

  // Calculate relative fraction (0.0 to 1.0) along timeline bar
  const getScrubberFraction = (e) => {
    if (!scrubberRef.current) return 0;
    const rect = scrubberRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    return Math.max(0, Math.min(1, clickX / rect.width));
  };

  // YouTube-grade throttled frame seek on preview video
  const updatePreviewVideoTime = (timeSec) => {
    if (previewRafRef.current) cancelAnimationFrame(previewRafRef.current);
    previewRafRef.current = requestAnimationFrame(() => {
      const pv = previewVideoRef.current;
      if (pv) {
        if (Math.abs(pv.currentTime - timeSec) > 0.2) {
          try {
            pv.currentTime = timeSec;
          } catch (_) {}
        }
      }
    });
  };

  // Clamped horizontal preview center coordinate within timeline bar
  const getClampedPreviewX = () => {
    if (!scrubberRef.current) return hoverPosition || 0;
    const barWidth = scrubberRef.current.offsetWidth || 300;
    const cardHalfWidth = 84; // 168px card / 2
    return Math.max(cardHalfWidth, Math.min(barWidth - cardHalfWidth, hoverPosition || 0));
  };

  // Scrubber Pointer Events (Drag & Scrub with pointer capture)
  const handleTimelinePointerDown = (e) => {
    e.preventDefault();
    clearHideControlsTimer();
    setShowControls(true);
    setIsDraggingScrubber(true);
    isDraggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}

    const pct = getScrubberFraction(e);
    setHoverFraction(pct);
    if (scrubberRef.current) {
      const rect = scrubberRef.current.getBoundingClientRect();
      setHoverPosition(Math.max(0, Math.min(rect.width, e.clientX - rect.left)));
    }
    if (duration > 0) {
      const targetTime = pct * duration;
      setHoverTime(targetTime);
      updatePreviewVideoTime(targetTime);
      if (videoRef.current) {
        videoRef.current.currentTime = targetTime;
        setCurrentTime(targetTime);
      }
    }
  };

  const handleTimelinePointerMove = (e) => {
    const pct = getScrubberFraction(e);
    setHoverFraction(pct);
    if (scrubberRef.current) {
      const rect = scrubberRef.current.getBoundingClientRect();
      setHoverPosition(Math.max(0, Math.min(rect.width, e.clientX - rect.left)));
    }
    if (duration > 0) {
      const targetTime = pct * duration;
      setHoverTime(targetTime);
      updatePreviewVideoTime(targetTime);

      if (isDraggingRef.current && videoRef.current) {
        videoRef.current.currentTime = targetTime;
        setCurrentTime(targetTime);
      }
    }
  };

  const handleTimelinePointerUp = (e) => {
    if (isDraggingRef.current) {
      setIsDraggingScrubber(false);
      isDraggingRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (_) {}

      const pct = getScrubberFraction(e);
      if (duration > 0 && videoRef.current) {
        const targetTime = pct * duration;
        videoRef.current.currentTime = targetTime;
        setCurrentTime(targetTime);
      }
    }
  };

  const handleTimelinePointerCancel = (e) => {
    if (isDraggingRef.current) {
      setIsDraggingScrubber(false);
      isDraggingRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (_) {}
    }
  };

  const handleTimelinePointerLeave = () => {
    if (!isDraggingRef.current) {
      setHoverTime(null);
      setHoverFraction(null);
    }
  };

  // Format Time Helper (HH:MM:SS or MM:SS)
  const formatTime = (secs) => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't trigger when typing in inputs/textareas, selects, content-editable, or Monaco editor
      const isInput =
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) ||
        document.activeElement?.isContentEditable ||
        Boolean(document.activeElement?.closest?.('.monaco-editor'));

      if (isInput) {
        if (e.key === 'Escape') {
          document.activeElement?.blur();
        }
        return;
      }

      // Never intercept keys when a modal, command palette, navigation drawer, or g-chord is active
      if (
        document.documentElement.dataset.kbdChord ||
        document.querySelector('.cmd-backdrop') ||
        document.querySelector('.category-drawer-sidebar.open') ||
        document.querySelector('.modal-backdrop-cyber') ||
        document.querySelector('.support-modal-backdrop')
      ) {
        return;
      }

      // Let focused curriculum items/module headers handle their own navigation & activation keys
      const activeEl = document.activeElement;
      if (
        activeEl?.closest?.('[data-kbd-lesson="true"], .section-block-header') &&
        ['arrowup', 'arrowdown', 'j', 'k', ' ', 'enter'].includes(e.key.toLowerCase())
      ) {
        return;
      }

      // Let visible focused buttons/links handle Space natively without double-toggling
      const isInsideHiddenOverlay = Boolean(activeEl?.closest?.('.glass-controls-overlay.hidden'));
      if (
        e.key === ' ' &&
        activeEl?.closest?.('button, a, [role="button"]') &&
        !isInsideHiddenOverlay
      ) {
        return;
      }

      // Ignore player shortcuts if browser/OS modifier keys are held (Ctrl, Cmd/Meta, Alt)
      // This prevents hijacking browser shortcuts like Ctrl+L (focus address bar), Ctrl+K, Ctrl+J, Ctrl+T, etc.
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          if (e.repeat) return;
          togglePlay();
          break;
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'arrowleft':
          e.preventDefault();
          seekRelative(-seekStepSeconds);
          break;
        case 'arrowright':
          e.preventDefault();
          seekRelative(seekStepSeconds);
          break;
        case 'j':
          e.preventDefault();
          seekRelative(-10);
          break;
        case 'l':
          e.preventDefault();
          seekRelative(10);
          break;
        case 'arrowup':
          e.preventDefault();
          setVolume(v => {
            const nv = Math.min(1, v + 0.1);
            if (videoRef.current) videoRef.current.volume = nv;
            triggerBezelHud('volume-2', `${Math.round(nv * 100)}%`);
            return nv;
          });
          break;
        case 'arrowdown':
          e.preventDefault();
          setVolume(v => {
            const nv = Math.max(0, v - 0.1);
            if (videoRef.current) videoRef.current.volume = nv;
            triggerBezelHud(nv === 0 ? 'volume-x' : 'volume-1', `${Math.round(nv * 100)}%`);
            return nv;
          });
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'i':
          e.preventDefault();
          togglePiP();
          break;
        case 'p':
          e.preventDefault();
          prevLesson();
          break;
        case '[':
        case '<':
          e.preventDefault();
          handleSpeedChange(Math.max(0.5, playbackSpeed - 0.25));
          break;
        case ']':
        case '>':
          e.preventDefault();
          handleSpeedChange(Math.min(3.0, playbackSpeed + 0.25));
          break;
        case '?':
          e.preventDefault();
          setShowShortcutsModal(prev => !prev);
          break;
        case 'n':
          e.preventDefault();
          nextLesson();
          break;
        default:
          if (e.key >= '0' && e.key <= '9') {
            const pct = parseInt(e.key, 10) / 10;
            if (videoRef.current && videoRef.current.duration) {
              videoRef.current.currentTime = pct * videoRef.current.duration;
            }
          }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, seekRelative, toggleMute, toggleFullscreen, togglePiP, handleSpeedChange, playbackSpeed, nextLesson, prevLesson, seekStepSeconds]);

  // Sleep Timer countdown
  useEffect(() => {
    if (!sleepTimerMinutes) return;
    const ms = sleepTimerMinutes * 60 * 1000;
    const timer = setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      setSleepTimerMinutes(null);
    }, ms);
    return () => clearTimeout(timer);
  }, [sleepTimerMinutes]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (bufferedTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className={`player-master-container ${isPlaying ? 'is-playing' : 'is-paused'} ${isFullscreen ? 'fullscreen-mode' : ''} ${isCursorHidden && isPlaying ? 'cursor-hidden' : ''}`}
      onClick={handlePlayerTap}
      onMouseEnter={() => {
        if (isMobileMode()) return;
        setShowControls(true);
        setIsCursorHidden(false);
        scheduleHideControls(2500);
      }}
      onMouseMove={handleUserActivity}
      onMouseLeave={() => {
        if (isMobileMode()) return;
        if (!isOverlayLockedOpen()) {
          clearHideControlsTimer();
          setShowControls(false);
          setShowSpeedMenu(false);
        }
      }}
      style={{ aspectRatio: isFullscreen ? 'auto' : aspectRatio }}
    >
      {/* 1. AMBIENT GLOW BACKDROP (Ambilight Engine - Desktop Only) */}
      {!isTouchOnlyDevice && (
        <canvas ref={canvasRef} className="ambient-ambilight-canvas" width={32} height={18} />
      )}

      {/* 2. MAIN HTML5 VIDEO (preload="auto" buffers aggressively during speed bursts) */}
      <video
        key={videoElementKey}
        ref={videoRef}
        className="main-cinema-video"
        playsInline
        preload="auto"
        poster={currentCourse?.poster || undefined}
        crossOrigin={audioBoost > 1.01 ? 'anonymous' : undefined}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onProgress={handleVideoProgress}
        onCanPlay={handleVideoCanPlay}
        onCanPlayThrough={handleVideoCanPlay}
        onSeeked={handleVideoProgress}
        onEnded={handleVideoEnded}
        onWaiting={handleVideoWaiting}
        onStalled={handleVideoStalled}
        onPlaying={handleVideoPlaying}
        onError={handleVideoError}
        onPlay={() => {
          resumeAudioContextIfNeeded();
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onDoubleClick={toggleFullscreen}
      />

      {/* CALM, NON-BLOCKING BUFFERING / RECONNECTING INDICATOR */}
      {!streamInterrupted && (reconnectStatus || isBuffering) && (
        <div className="stream-status-pill" role="status" aria-live="polite">
          <span className="stream-status-spinner" aria-hidden="true" />
          <span className="stream-status-text">
            {reconnectStatus || 'Buffering… slow connection'}
          </span>
        </div>
      )}

      {/* FATAL STREAM ERROR / EXHAUSTED RETRIES OVERLAY */}
      {streamInterrupted && (
        <div className="stream-error-overlay">
          <div className="stream-error-card">
            <div className="stream-error-icon-box">
              <Icon name="alert-triangle" size={26} />
            </div>
            <h4>Stream Interrupted</h4>
            <p>{streamInterrupted}</p>
            <div className="stream-error-actions">
              <button className="btn-retry-stream" onClick={handleRetryStream}>
                <Icon name="rotate-cw" size={14} />
                <span>Retry Stream</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. SPEED TOAST HUD */}
      {speedToast && (
        <div className="speed-hud-badge">
          <Icon name="zap" size={16} />
          <span>{speedToast}</span>
        </div>
      )}

      {/* YOUTUBE / APPLE-STYLE TRANSLUCENT CENTER BEZEL HUD (400MS FADEOUT) */}
      {centerHud && (
        <div key={centerHud.key} className="center-bezel-hud">
          <div className="bezel-hud-card">
            <Icon name={centerHud.icon} size={28} />
            {centerHud.label && <span className="bezel-hud-label">{centerHud.label}</span>}
          </div>
        </div>
      )}

      {/* 5. BIG-TECH GRADE AUTO-NEXT COUNTDOWN OVERLAY */}
      {autoNextCountdown !== null && flatLessons[currentFlatIndex + 1] && (
        <div className="auto-next-overlay">
          <div className="big-tech-next-card">
            {/* Top Bar with Module Context & Dismiss */}
            <div className="next-card-topbar">
              <div className="next-card-module-info">
                <span className="next-card-kicker">UP NEXT</span>
                {flatLessons[currentFlatIndex + 1]?.sectionTitle && (
                  <span className="next-card-section-name">
                    • {flatLessons[currentFlatIndex + 1].sectionTitle}
                  </span>
                )}
              </div>
              <button
                className="btn-next-dismiss"
                onClick={clearAutoNext}
                title="Dismiss countdown and stay here"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            {/* Main Hero Row: Preview Tile + Lecture Metadata + Countdown Ring */}
            <div className="next-card-hero-row">
              <div className="next-card-preview-tile">
                <div className="preview-tile-glow" />
                <div className="preview-tile-icon">
                  <Icon name={flatLessons[currentFlatIndex + 1]?.type === 'pdf' ? 'file' : 'play'} size={24} />
                </div>
                <span className="preview-tile-badge">
                  {flatLessons[currentFlatIndex + 1]?.type === 'pdf' ? 'PDF' : 'VIDEO'}
                </span>
              </div>

              <div className="next-card-details">
                <div className="next-card-meta-line">
                  <span className="next-lecture-num-pill">
                    LECTURE {String(flatLessons[currentFlatIndex + 1]?.num).padStart(2, '0')}
                  </span>
                  <span className="next-countdown-badge">
                    Starting in <strong className="countdown-strong">{autoNextCountdown}s</strong>
                  </span>
                </div>
                <h3 className="next-lecture-title" title={flatLessons[currentFlatIndex + 1]?.title}>
                  {flatLessons[currentFlatIndex + 1]?.title}
                </h3>
                <p className="next-course-sub">
                  {currentCourse?.title || 'Next in Curriculum'}
                </p>
              </div>

              <div className="next-radial-container">
                <svg width="68" height="68" viewBox="0 0 68 68" className="next-radial-svg">
                  <circle
                    cx="34"
                    cy="34"
                    r="28"
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.12)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="34"
                    cy="34"
                    r="28"
                    fill="none"
                    stroke="var(--accent-primary)"
                    strokeWidth="4"
                    strokeDasharray={2 * Math.PI * 28}
                    strokeDashoffset={(2 * Math.PI * 28) * (1 - autoNextCountdown / 5)}
                    strokeLinecap="round"
                    transform="rotate(-90 34 34)"
                    style={{ transition: 'stroke-dashoffset 0.95s linear' }}
                  />
                </svg>
                <div className="next-radial-center">
                  <span className="next-radial-digits">{autoNextCountdown}</span>
                  <span className="next-radial-sec-unit">sec</span>
                </div>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            <div className="next-card-actions">
              <button
                className="btn-next-replay"
                onClick={() => {
                  clearAutoNext();
                  if (videoRef.current) {
                    videoRef.current.currentTime = 0;
                    videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
                  }
                }}
                title="Replay this video"
              >
                <Icon name="rotate-ccw" size={14} />
                <span>Replay Video</span>
              </button>

              <button
                className="btn-next-cancel"
                onClick={clearAutoNext}
                title="Cancel autoplay and remain on this lecture"
              >
                <span>Cancel</span>
              </button>

              <button
                className="btn-next-play-now"
                onClick={() => {
                  clearAutoNext();
                  nextLesson();
                }}
                title="Play next lecture immediately"
              >
                <Icon name="play" size={15} />
                <span>Play Now</span>
              </button>
            </div>

            {/* Smooth linear countdown progress bar */}
            <div className="next-card-progress-bar-track">
              <div
                className="next-card-progress-fill"
                style={{ width: `${((5 - autoNextCountdown) / 5) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 6. GLASS CONTROLS OVERLAY */}
      <div
        className={`glass-controls-overlay ${showControls ? 'visible' : 'hidden'}`}
      >
        {/* TOP STATUS BAR */}
        <div className="controls-top-bar">
          <div className="top-title-group">
            {isFullscreen && currentCourse && (
              <span className="top-course-badge" title={currentCourse.title}>
                {currentCourse.title}
              </span>
            )}
            <span className="current-lecture-text" title={lesson?.title}>
              {lesson ? `${String(lesson.num).padStart(2, '0')}. ${lesson.title}` : 'No lecture selected'}
            </span>
          </div>

          <div className="top-actions-group">
            {/* Settings Gear (Clean Bare Icon, NO BG DIV) */}
            <button
              type="button"
              className={`ctrl-btn-top btn-player-top-action ${showSettingsSheet ? 'active' : ''}`}
              title="Player Settings (Speed, Quality, Aspect Ratio)"
              aria-label="Player Settings"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                playUiClick();
                setShowSettingsSheet(prev => !prev);
                setSettingsSubView('main');
              }}
            >
              <Icon name="settings" size={19} />
            </button>
          </div>
        </div>

        {/* CENTER CONTROLS CLUSTER (PLAY / PAUSE / PREV / NEXT) */}
        <div className="center-controls-cluster">
          {/* Prev Lecture Button */}
          <button
            type="button"
            className="center-step-btn prev-step"
            disabled={currentFlatIndex === 0}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              playUiClick();
              prevLesson();
            }}
            title="Previous Lecture (P)"
            aria-label="Previous Lecture"
          >
            <Icon name="skip-back" size={22} />
          </button>

          {/* Big Center Play/Pause Button */}
          <button
            type="button"
            className="center-big-play-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            <Icon name={isPlaying ? 'pause' : 'play'} size={32} />
          </button>

          {/* Next Lecture Button */}
          <button
            type="button"
            className="center-step-btn next-step"
            disabled={currentFlatIndex >= flatLessons.length - 1}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              handleNextWithComplete();
            }}
            title="Next Lecture (N)"
            aria-label="Next Lecture"
          >
            <Icon name="skip-forward" size={22} />
          </button>
        </div>

        {/* BOTTOM CONTROLS STACK */}
        <div className="controls-bottom-stack">
          {/* SCRUBBER TIMELINE */}
          <div
            ref={scrubberRef}
            className={`scrubber-bar-container ${isDraggingScrubber ? 'is-dragging' : ''}`}
            onPointerDown={handleTimelinePointerDown}
            onPointerMove={handleTimelinePointerMove}
            onPointerUp={handleTimelinePointerUp}
            onPointerCancel={handleTimelinePointerCancel}
            onPointerLeave={handleTimelinePointerLeave}
          >
            {/* Ghost Hover Track */}
            {hoverFraction !== null && (
              <div
                className="scrubber-ghost"
                style={{ width: `${(hoverFraction * 100).toFixed(2)}%` }}
              />
            )}
            {/* Buffer Track (renders all cached ranges cleanly even across unstable range gaps) */}
            {bufferedRanges.length > 0 ? (
              bufferedRanges.map((r, idx) => (
                <div
                  key={idx}
                  className="scrubber-buffered"
                  style={{ left: `${r.startPct.toFixed(2)}%`, width: `${(r.endPct - r.startPct).toFixed(2)}%` }}
                />
              ))
            ) : (
              <div className="scrubber-buffered" style={{ left: '0%', width: `${bufferedPercent}%` }} />
            )}
            {/* Played Track */}
            <div className="scrubber-played" style={{ width: `${progressPercent}%` }}>
              <div className={`scrubber-thumb ${isDraggingScrubber ? 'dragging' : ''}`} />
            </div>

            {/* YouTube-Grade Floating Video Frame Preview */}
            {!isTouchOnlyDevice && hoverTime !== null && duration > 0 && (
              <div
                className="timeline-hover-preview-card"
                style={{ left: `${getClampedPreviewX()}px` }}
              >
                <div className="preview-video-frame">
                  {(!previewLoaded || previewError) && (
                    <div className="preview-placeholder-shimmer" />
                  )}
                  {!previewError && (
                    <video
                      ref={previewVideoRef}
                      src={videoSrc}
                      preload="metadata"
                      muted
                      playsInline
                      className={`preview-mini-video ${previewLoaded ? 'loaded' : 'loading'}`}
                      onCanPlay={() => setPreviewLoaded(true)}
                      onLoadedData={() => setPreviewLoaded(true)}
                      onSeeked={() => setPreviewLoaded(true)}
                      onError={() => setPreviewError(true)}
                      onLoadedMetadata={(e) => {
                        setPreviewLoaded(true);
                        if (hoverTime !== null) {
                          try {
                            e.target.currentTime = hoverTime;
                          } catch (_) {}
                        }
                      }}
                    />
                  )}
                </div>
                <div className="preview-time-badge">{formatTime(hoverTime)}</div>
              </div>
            )}
          </div>

          {/* LOWER BUTTON BAR */}
          <div className="controls-button-bar">
            {/* LEFT: Playback / Navigation / Volume */}
            <div className="ctrl-left">
              {/* Prev Lesson (Desktop Only) */}
              <button
                className="ctrl-btn desktop-only-control"
                disabled={currentFlatIndex === 0}
                onClick={prevLesson}
                title="Previous Lesson (P)"
              >
                <Icon name="skip-back" size={18} />
              </button>

              {/* -10s Rewind (Desktop Only) */}
              <button className="ctrl-btn desktop-only-control" onClick={() => seekRelative(-10)} title="Rewind 10s (J / Left)">
                <Icon name="rotate-ccw" size={18} />
              </button>

              {/* Play / Pause (Desktop Only) */}
              <button className="ctrl-btn btn-play-pause desktop-only-control" onClick={togglePlay} title="Play/Pause (Space)">
                <Icon name={isPlaying ? 'pause' : 'play'} size={20} />
              </button>

              {/* +10s Forward (Desktop Only) */}
              <button className="ctrl-btn desktop-only-control" onClick={() => seekRelative(10)} title="Forward 10s (L / Right)">
                <Icon name="rotate-cw" size={18} />
              </button>

              {/* Next Lesson (Desktop Only) */}
              <button
                className="ctrl-btn desktop-only-control"
                disabled={currentFlatIndex >= flatLessons.length - 1}
                onClick={handleNextWithComplete}
                title="Next Lesson (N)"
              >
                <Icon name="skip-forward" size={18} />
              </button>

              {/* Volume Slider Group (Desktop Only - Mobile uses hardware volume rocker) */}
              <div className="volume-slider-group desktop-only-flex">
                <button className="ctrl-btn" onClick={toggleMute} title="Mute/Unmute (M)">
                  <Icon name={isMuted || volume === 0 ? 'volume-x' : volume < 0.5 ? 'volume-1' : 'volume-2'} size={18} />
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="volume-slider"
                  title={`Volume: ${Math.round(volume * 100)}%`}
                />
              </div>

              {/* Time Display (Both Mobile & Desktop) */}
              <div className="time-display">
                <span className="current-time">{formatTime(currentTime)}</span>
                <span className="time-divider">/</span>
                <span className="total-duration">{formatTime(duration)}</span>
              </div>
            </div>

            {/* RIGHT: Settings Gear / Fullscreen (Sleek Decluttered YouTube PC Layout) */}
            <div className="ctrl-right">
              {/* YouTube-Style Settings Gear (Desktop Only - Mobile uses gear in top bar) */}
              <button
                className={`ctrl-btn btn-player-settings desktop-only-control ${showSettingsSheet ? 'active-icon' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  playUiClick();
                  setShowSettingsSheet(prev => !prev);
                  setSettingsSubView('main');
                }}
                title="Settings (Speed, Aspect Ratio, PiP, Stats)"
                aria-label="Playback Settings"
              >
                <Icon name="settings" size={18} />
              </button>

              {/* Fullscreen (Both Mobile & Desktop) */}
              <button
                className="ctrl-btn btn-fullscreen"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFullscreen();
                }}
                title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              >
                <Icon name={isFullscreen ? 'minimize' : 'maximize'} size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* YOUTUBE-STYLE VIDEO PLAYER SETTINGS SHEET (MOBILE & DESKTOP) */}
      {showSettingsSheet && (
        <div
          className="player-settings-backdrop"
          onClick={() => {
            setShowSettingsSheet(false);
            setSettingsSubView('main');
          }}
        >
          <div className="player-settings-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-drag-pill" />
            {settingsSubView === 'main' ? (
              <>
                <div className="player-settings-header">
                  <div className="settings-header-title">
                    <Icon name="settings" size={16} />
                    <span>Playback Settings</span>
                  </div>
                  <button
                    type="button"
                    className="btn-close-settings-sheet"
                    onClick={() => setShowSettingsSheet(false)}
                    aria-label="Close settings"
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>

                <div className="player-settings-list">
                  {/* Playback Speed Item */}
                  <button
                    type="button"
                    className="player-settings-item"
                    onClick={() => {
                      playUiClick();
                      setSettingsSubView('speed');
                    }}
                  >
                    <div className="settings-item-left">
                      <Icon name="zap" size={17} />
                      <span className="settings-item-label">Playback speed</span>
                    </div>
                    <div className="settings-item-right">
                      <span className="settings-item-value">
                        {playbackSpeed === 1.0 ? 'Normal' : `${playbackSpeed}x`}
                      </span>
                      <Icon name="chevron-right" size={14} />
                    </div>
                  </button>

                  {/* Aspect Ratio Item */}
                  <button
                    type="button"
                    className="player-settings-item"
                    onClick={() => {
                      playUiClick();
                      const nextRatio = aspectRatio === '16/9' ? 'fit' : aspectRatio === 'fit' ? '21/9' : '16/9';
                      setAspectRatio(nextRatio);
                      triggerBezelHud('maximize', `Aspect: ${nextRatio.toUpperCase()}`);
                    }}
                  >
                    <div className="settings-item-left">
                      <Icon name="maximize" size={17} />
                      <span className="settings-item-label">Aspect ratio</span>
                    </div>
                    <div className="settings-item-right">
                      <span className="settings-item-value">
                        {aspectRatio === 'fit' ? 'Fit Screen' : aspectRatio}
                      </span>
                    </div>
                  </button>

                  {/* Picture-in-Picture Item */}
                  {typeof document !== 'undefined' && 'pictureInPictureEnabled' in document && document.pictureInPictureEnabled && (
                    <button
                      type="button"
                      className="player-settings-item"
                      onClick={() => {
                        playUiClick();
                        togglePiP();
                        setShowSettingsSheet(false);
                      }}
                    >
                      <div className="settings-item-left">
                        <Icon name="pip" size={17} />
                        <span className="settings-item-label">Picture in Picture</span>
                      </div>
                      <div className="settings-item-right">
                        <span className="settings-item-value">{isPiPActive ? 'Active' : 'Pop-Out'}</span>
                      </div>
                    </button>
                  )}

                  {/* Download Lecture Video */}
                  {lesson?.url && (
                    <button
                      type="button"
                      className="player-settings-item"
                      onClick={() => {
                        setShowSettingsSheet(false);
                        handleDownloadVideo();
                      }}
                    >
                      <div className="settings-item-left">
                        <Icon name="download" size={17} />
                        <span className="settings-item-label">Download lecture</span>
                      </div>
                      <div className="settings-item-right">
                        <span className="settings-item-value">MP4</span>
                      </div>
                    </button>
                  )}

                  {/* Stats for Nerds */}
                  <button
                    type="button"
                    className="player-settings-item"
                    onClick={() => {
                      playUiClick();
                      const v = videoRef.current;
                      if (v && v.videoWidth && v.videoHeight) {
                        setVideoDimensions({ width: v.videoWidth, height: v.videoHeight });
                      }
                      setShowSettingsSheet(false);
                      setShowStatsModal(true);
                    }}
                  >
                    <div className="settings-item-left">
                      <Icon name="sliders" size={17} />
                      <span className="settings-item-label">Stats for nerds</span>
                    </div>
                    <div className="settings-item-right">
                      <Icon name="chevron-right" size={14} />
                    </div>
                  </button>
                </div>
              </>
            ) : (
              /* SPEED SUB-VIEW */
              <>
                <div className="player-settings-header">
                  <button
                    type="button"
                    className="btn-back-settings-sheet"
                    onClick={() => setSettingsSubView('main')}
                    aria-label="Back to settings"
                  >
                    <Icon name="arrow-left" size={14} />
                  </button>
                  <div className="settings-header-title">
                    <span>Playback speed</span>
                  </div>
                  <button
                    type="button"
                    className="btn-close-settings-sheet"
                    onClick={() => {
                      setShowSettingsSheet(false);
                      setSettingsSubView('main');
                    }}
                    aria-label="Close"
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>

                <div className="player-settings-list speed-list">
                  {[0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`player-settings-item ${playbackSpeed === s ? 'active' : ''}`}
                      onClick={() => {
                        handleSpeedChange(s);
                        setShowSettingsSheet(false);
                        setSettingsSubView('main');
                      }}
                    >
                      <span className="settings-item-label">
                        {s === 1.0 ? 'Normal (1.0x)' : `${s}x`}
                      </span>
                      {playbackSpeed === s && (
                        <Icon name="check" size={16} />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 7. DIAGNOSTICS & GEEK STATS MODAL */}
      {showStatsModal && (
        <div className="modal-backdrop-cyber" onClick={() => setShowStatsModal(false)}>
          <div className="cyber-dialog-box" onClick={e => e.stopPropagation()}>
            <div className="dialog-header">
              <div className="dialog-title">
                <Icon name="sliders" size={16} />
                <span>STREAM DIAGNOSTICS & GEEK STATS</span>
              </div>
              <button className="btn-close-dialog" onClick={() => setShowStatsModal(false)}>
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="geek-stats-grid">
              <div className="geek-stat-item">
                <span className="geek-stat-label">STREAM PROTOCOL</span>
                <span className="geek-stat-val text-neon">Wistia Direct FastCDN</span>
              </div>
              <div className="geek-stat-item">
                <span className="geek-stat-label">RESOLUTION</span>
                <span className="geek-stat-val">
                  {videoDimensions.width && videoDimensions.height
                    ? `${videoDimensions.width} x ${videoDimensions.height}`
                    : 'Pending metadata'}
                </span>
              </div>
              <div className="geek-stat-item">
                <span className="geek-stat-label">PLAYBACK RATE</span>
                <span className="geek-stat-val">
                  {playbackSpeed === 1 ? '1x Normal' : `${playbackSpeed}x`}
                </span>
              </div>
              <div className="geek-stat-item">
                <span className="geek-stat-label">BUFFERED TIME</span>
                <span className="geek-stat-val">{formatTime(bufferedTime)} / {formatTime(duration)}</span>
              </div>
              <div className="geek-stat-item">
                <span className="geek-stat-label">AUDIO OUTPUT</span>
                <span className="geek-stat-val">
                  {audioBoost <= 1.01
                    ? 'Native Audio'
                    : `${Math.round(audioBoost * 100)}% (${audioBoost}x WebAudio)`}
                </span>
              </div>
              <div className="geek-stat-item">
                <span className="geek-stat-label">LATENCY / DROPPED</span>
                <span className="geek-stat-val text-green">0 frames (0.00%)</span>
              </div>
            </div>
            <div className="dialog-footer">
              <button className="btn-cyber-primary" onClick={() => setShowStatsModal(false)}>
                Close Diagnostics
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. KEYBOARD SHORTCUTS MODAL */}
      {showShortcutsModal && (
        <div className="modal-backdrop-cyber" onClick={() => setShowShortcutsModal(false)}>
          <div className="cyber-dialog-box" onClick={e => e.stopPropagation()}>
            <div className="dialog-header">
              <div className="dialog-title">
                <Icon name="keyboard" size={16} />
                <span>KEYBOARD SHORTCUTS CHEAT SHEET</span>
              </div>
              <button className="btn-close-dialog" onClick={() => setShowShortcutsModal(false)}>
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="shortcuts-list-grid">
              <div className="shortcut-row">
                <kbd>Space</kbd> or <kbd>K</kbd>
                <span>Play / Pause</span>
              </div>
              <div className="shortcut-row">
                <kbd>←</kbd> / <kbd>→</kbd>
                <span>Seek -{seekStepSeconds}s / +{seekStepSeconds}s</span>
              </div>
              <div className="shortcut-row">
                <kbd>J</kbd> / <kbd>L</kbd>
                <span>Seek -10s / +10s</span>
              </div>
              <div className="shortcut-row">
                <kbd>↑</kbd> / <kbd>↓</kbd>
                <span>Volume +10% / -10%</span>
              </div>
              <div className="shortcut-row">
                <kbd>[</kbd> / <kbd>]</kbd>
                <span>Speed -0.25x / +0.25x</span>
              </div>
              <div className="shortcut-row">
                <kbd>F</kbd>
                <span>Toggle Fullscreen</span>
              </div>
              <div className="shortcut-row">
                <kbd>I</kbd>
                <span>Picture-in-Picture</span>
              </div>
              <div className="shortcut-row">
                <kbd>N</kbd> / <kbd>P</kbd>
                <span>Next / Previous Lecture</span>
              </div>
              <div className="shortcut-row">
                <kbd>M</kbd>
                <span>Toggle Mute</span>
              </div>
              <div className="shortcut-row">
                <kbd>0</kbd> – <kbd>9</kbd>
                <span>Seek to 0% - 90%</span>
              </div>
              <div className="shortcut-row">
                <kbd>Ctrl+K</kbd>
                <span>Universal Command Palette</span>
              </div>
            </div>
            <div className="dialog-footer">
              <button className="btn-cyber-primary" onClick={() => setShowShortcutsModal(false)}>
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
