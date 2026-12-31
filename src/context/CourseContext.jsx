import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  fetchCoursesMeta,
  getInstantCoursesMeta,
  fetchCourseById,
  getFullSearchIndex,
  getStoredTheme,
  saveStoredTheme,
  getStoredAuth,
  setStoredAuth,
  getStoredUser,
  getStoredProgress,
  saveLessonProgress,
  getStoredResume,
  saveStoredResume,
  getStoredSpeed,
  saveStoredSpeed,
  getStoredBatchLastWatched,
  saveStoredBatchLastWatched,
  saveModuleProgress,
  exportBackupData,
  importBackupData,
  getContinueLearningList,
  saveStoredPlaybackSession
} from '../utils/courseApi';
import { playUiClick, playSuccessChime } from '../utils/audio';

export const THEME_CYCLE = ['cyber-amber', 'obsidian', 'matrix-emerald', 'synthwave'];
export const THEME_CYCLE_INTERVAL = 32000; // 7s ultra-smooth transition + 25s still dwell time

const CourseContext = createContext(null);

export const CourseProvider = ({ children }) => {
  // Theme & Sound (Starts on saved theme or Cyber Amber, auto-loops smoothly only if enabled)
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('unlocked_theme') || getStoredTheme() || 'cyber-amber';
  });
  const [themeIndex, setThemeIndex] = useState(() => {
    const t = localStorage.getItem('unlocked_theme') || 'cyber-amber';
    const idx = THEME_CYCLE.indexOf(t);
    return idx !== -1 ? idx : 0;
  });
  const [isAutoTheme, setIsAutoTheme] = useState(() => {
    return localStorage.getItem('unlocked_auto_theme') !== 'false';
  });

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(getStoredAuth);
  const [currentUser, setCurrentUser] = useState(getStoredUser);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Support / Donation UPI Modal
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);

  // Courses & Catalog
  const [coursesMeta, setCoursesMeta] = useState(getInstantCoursesMeta);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [catalogSearch, setCatalogSearch] = useState('');

  // Active Course View
  const [currentCourse, setCurrentCourse] = useState(null);
  const [isLoadingCourse, setIsLoadingCourse] = useState(false);
  const [flatLessons, setFlatLessons] = useState([]);
  const [currentFlatIndex, setCurrentFlatIndex] = useState(0);

  // Player & UI Preferences
  const [playbackSpeed, setPlaybackSpeed] = useState(getStoredSpeed);
  const [audioBoost, setAudioBoost] = useState(1.0); // 1.0 = normal, up to 2.0 = 200% boost
  const [resumeData, setResumeData] = useState(getStoredResume);
  const [progressData, setProgressData] = useState(getStoredProgress);

  // Playback & Curriculum Sidebar Auto-Focus
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [shouldAutoplayVideo, setShouldAutoplayVideo] = useState(false);

  // Arrow key skip interval in seconds (5, 10, 15, 30, 60)
  const [seekStepSeconds, setSeekStepSecondsState] = useState(() => {
    const saved = parseInt(localStorage.getItem('unlocked_seek_step'), 10);
    return [5, 10, 15, 30, 60].includes(saved) ? saved : 5;
  });

  const setSeekStepSeconds = useCallback((sec) => {
    const s = parseInt(sec, 10) || 5;
    setSeekStepSecondsState(s);
    localStorage.setItem('unlocked_seek_step', String(s));
  }, []);

  const [curriculumPreference, setCurriculumPreferenceState] = useState(() => {
    return localStorage.getItem('unlocked_curriculum_pref') || 'always';
  });
  const [isCurriculumManualOpen, setIsCurriculumManualOpen] = useState(null);

  const setCurriculumPreference = useCallback((pref) => {
    setCurriculumPreferenceState(pref);
    localStorage.setItem('unlocked_curriculum_pref', pref);
    setIsCurriculumManualOpen(null);
  }, []);

  const toggleCurriculum = useCallback((forceVal = null) => {
    playUiClick();
    setIsCurriculumManualOpen(prev => {
      if (forceVal !== null) return forceVal;
      if (prev === null) {
        if (curriculumPreference === 'hidden') return true;
        if (curriculumPreference === 'always') return false;
        return isVideoPlaying ? true : false;
      }
      return !prev;
    });
  }, [curriculumPreference, isVideoPlaying]);

  // Command Palette & Global Search
  const [isCmdOpen, setIsCmdOpen] = useState(false);
  const [cmdInitialQuery, setCmdInitialQuery] = useState('');

  const openCommandPalette = useCallback((initialQuery = '') => {
    setCmdInitialQuery(typeof initialQuery === 'string' ? initialQuery : '');
    setIsCmdOpen(true);
  }, []);

  // Stackable Actionable Toasts (Pillar 6)
  const [toasts, setToasts] = useState([]);
  const [toastMessage, setToastMessage] = useState(null);
  const lastToastRef = useRef({ msg: '', time: 0 });

  const dismissToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((msg, duration = 3500, action = null) => {
    if (!msg) return null;
    const now = Date.now();
    // Prevent duplicate toast spam if identical message was fired within 600ms
    if (lastToastRef.current.msg === msg && (now - lastToastRef.current.time) < 600) {
      return null;
    }
    lastToastRef.current = { msg, time: now };

    const id = Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const newToast = { id, message: msg, duration, action, createdAt: now };

    setToastMessage(msg); // backwards compatibility
    setToasts(prev => {
      // Deduplicate if identical message is already in active stack
      if (prev.some(t => t.message === msg)) {
        return prev;
      }
      return [...prev.slice(-3), newToast];
    });

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
      setToastMessage(prev => (prev === msg ? null : prev));
    }, duration);

    return id;
  }, []);

  // Continue Learning Shelf (Pillar 2)
  const [continueLearningList, setContinueLearningList] = useState(getContinueLearningList);

  const updatePlaybackSession = useCallback((session) => {
    saveStoredPlaybackSession(session);
    setContinueLearningList(getContinueLearningList());
  }, []);

  // Floating Picture-in-Picture (PiP) Mini-Player (Pillar 5)
  const [pipVideo, setPipVideo] = useState(null); // { courseId, courseTitle, lessonNum, lessonTitle, url, currentTime, poster, flatIndex }

  const dockPiP = useCallback((data) => {
    setPipVideo(data);
  }, []);

  const closePiP = useCallback(() => {
    setPipVideo(null);
  }, []);

  // Theme switch (Manual selection pauses auto-cycling & uses snappy 250ms transition)
  const changeTheme = useCallback((newTheme) => {
    const idx = THEME_CYCLE.indexOf(newTheme);
    if (idx !== -1) {
      setThemeIndex(idx);
    }
    document.documentElement.setAttribute('data-auto-theme', 'false');
    setIsAutoTheme(false);
    localStorage.setItem('unlocked_auto_theme', 'false');
    setTheme(newTheme);
    saveStoredTheme(newTheme);
    playUiClick();
    showToast(`Theme switched to ${newTheme.toUpperCase()} (Auto-loop paused)`);
  }, [showToast]);

  // Page Visibility & Fullscreen Tracking for Maximum Performance
  const [isPageVisible, setIsPageVisible] = useState(() => !document.hidden);
  const [isFullscreenActive, setIsFullscreenActive] = useState(() => Boolean(document.fullscreenElement));

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsPageVisible(!document.hidden);
    };
    const handleWindowBlur = () => {
      if (document.hidden) setIsPageVisible(false);
    };
    const handleWindowFocus = () => {
      setIsPageVisible(true);
    };
    const handleFullscreenChange = () => {
      setIsFullscreenActive(Boolean(document.fullscreenElement));
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Toggle Theme Auto-Loop (ON / OFF)
  const toggleAutoTheme = useCallback((forceVal = null) => {
    setIsAutoTheme(prev => {
      const next = forceVal !== null ? forceVal : !prev;
      localStorage.setItem('unlocked_auto_theme', next ? 'true' : 'false');
      document.documentElement.setAttribute('data-auto-theme', next ? 'true' : 'false');
      return next;
    });
    playUiClick();
    const nextVal = forceVal !== null ? forceVal : !isAutoTheme;
    showToast(nextVal ? 'Theme Auto-Loop: ENABLED' : 'Theme Auto-Loop: DISABLED');
  }, [isAutoTheme, showToast]);

  // Select Theme Manually (turns off auto-loop synchronously for snappy 250ms switch)
  const selectThemeManual = useCallback((newTheme) => {
    const idx = THEME_CYCLE.indexOf(newTheme);
    if (idx !== -1) {
      setThemeIndex(idx);
    }
    document.documentElement.setAttribute('data-auto-theme', 'false');
    setIsAutoTheme(false);
    setTheme(newTheme);
    localStorage.setItem('unlocked_auto_theme', 'false');
    localStorage.setItem('unlocked_theme', newTheme);
    saveStoredTheme(newTheme);
    playUiClick();
    showToast(`Locked to ${newTheme.toUpperCase()} (Manual Mode)`);
  }, [showToast]);

  // Auto Theme Loop Timer (Frozen when user is not looking or video is in Fullscreen)
  useEffect(() => {
    if (!isAutoTheme || !isPageVisible || isFullscreenActive) return;

    const timer = setInterval(() => {
      setThemeIndex((prevIdx) => (prevIdx + 1) % THEME_CYCLE.length);
    }, THEME_CYCLE_INTERVAL);

    return () => clearInterval(timer);
  }, [isAutoTheme, isPageVisible, isFullscreenActive]);

  useEffect(() => {
    if (!isAutoTheme) return;
    setTheme(THEME_CYCLE[themeIndex] || 'cyber-amber');
  }, [isAutoTheme, themeIndex]);

  // Initial Load of metadata (skips redundant re-render if cached data matches)
  useEffect(() => {
    fetchCoursesMeta().then(data => {
      if (Array.isArray(data)) {
        setCoursesMeta(prev => {
          if (prev && prev.length === data.length && prev[0]?.id === data[0]?.id) {
            return prev;
          }
          return data;
        });
      }
      setIsLoadingMeta(false);
    });
  }, []);

  // Sync theme & auto-theme transition flag to root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-auto-theme', isAutoTheme ? 'true' : 'false');
  }, [isAutoTheme]);

  // Pause ambient CSS animations when tab is hidden or video is fullscreen
  useEffect(() => {
    document.documentElement.setAttribute(
      'data-ambient-paused',
      !isPageVisible || isFullscreenActive ? 'true' : 'false'
    );
  }, [isPageVisible, isFullscreenActive]);

  // Auth Operations
  const loginGuest = useCallback(() => {
    setStoredAuth(true, 'Guest');
    setIsAuthenticated(true);
    setCurrentUser('Guest');
    setShowLoginModal(false);
    playSuccessChime();
    showToast('Signed in as Guest');
  }, [showToast]);

  const loginUser = useCallback((user) => {
    setStoredAuth(true, user || 'User');
    setIsAuthenticated(true);
    setCurrentUser(user || 'User');
    setShowLoginModal(false);
    playSuccessChime();
    showToast(`Welcome back, ${user || 'User'}`);
  }, [showToast]);

  const logout = useCallback(() => {
    setStoredAuth(false);
    setIsAuthenticated(false);
    setCurrentUser('');
    playUiClick();
    showToast('Logged out securely.');
  }, [showToast]);

  // Open Course (loads target lecture or batch last-watched lecture paused unless autoPlay=true)
  const openCourse = useCallback(async (courseId, startFlatIndex = null, initialLessonNum = null, autoPlay = false) => {
    playUiClick();
    setIsLoadingCourse(true);
    const course = await fetchCourseById(courseId);
    if (!course) {
      showToast('Course not found');
      setCurrentCourse(null);
      setFlatLessons([]);
      setCurrentFlatIndex(0);
      setIsLoadingCourse(false);
      return null;
    }

    const flat = [];
    (course.sections || []).forEach((sec, sIdx) => {
      (sec.lessons || []).forEach((l) => {
        flat.push({
          ...l,
          sectionIndex: sIdx,
          sectionTitle: sec.title
        });
      });
    });

    setCurrentCourse(course);
    setFlatLessons(flat);

    // Determine target lecture priority:
    // 1. Explicit startFlatIndex if provided
    // 2. Explicit URL ?lesson=N param (initialLessonNum)
    // 3. Batch last-watched lecture index from storage
    // 4. Stored resume data if belongs to this course
    // 5. Default to 0 (first lecture)
    let targetIndex = 0;
    if (typeof startFlatIndex === 'number' && startFlatIndex >= 0 && startFlatIndex < flat.length) {
      targetIndex = startFlatIndex;
    } else if (initialLessonNum !== null && initialLessonNum !== undefined && String(initialLessonNum).trim() !== '') {
      const foundIdx = flat.findIndex(l => String(l.num) === String(initialLessonNum));
      if (foundIdx !== -1) {
        targetIndex = foundIdx;
      } else {
        const batchLastWatched = getStoredBatchLastWatched(courseId);
        if (typeof batchLastWatched === 'number' && batchLastWatched >= 0 && batchLastWatched < flat.length) {
          targetIndex = batchLastWatched;
        }
      }
    } else {
      const batchLastWatched = getStoredBatchLastWatched(courseId);
      if (typeof batchLastWatched === 'number' && batchLastWatched >= 0 && batchLastWatched < flat.length) {
        targetIndex = batchLastWatched;
      } else {
        const storedResume = getStoredResume();
        if (storedResume && storedResume.courseId === courseId && typeof storedResume.flatIndex === 'number' && storedResume.flatIndex >= 0 && storedResume.flatIndex < flat.length) {
          targetIndex = storedResume.flatIndex;
        } else {
          targetIndex = 0;
        }
      }
    }

    setCurrentFlatIndex(targetIndex);
    setShouldAutoplayVideo(Boolean(autoPlay));
    setIsLoadingCourse(false);

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Save batch last-watched & resume info
    if (flat[targetIndex]) {
      saveStoredBatchLastWatched(course.id, targetIndex);
      const resume = {
        courseId: course.id,
        courseTitle: course.title,
        lessonNum: flat[targetIndex].num,
        lessonTitle: flat[targetIndex].title,
        flatIndex: targetIndex,
        poster: course.poster
      };
      setResumeData(resume);
      saveStoredResume(resume);
    }
    return course;
  }, [showToast]);

  const closeCourse = useCallback((preserveInPiP = true) => {
    playUiClick();
    if (preserveInPiP && isVideoPlaying && currentCourse && flatLessons[currentFlatIndex]) {
      const activeL = flatLessons[currentFlatIndex];
      const activeVideoEl = typeof document !== 'undefined' ? document.querySelector('video.main-cinema-video') : null;
      const liveTime = activeVideoEl && !isNaN(activeVideoEl.currentTime) ? activeVideoEl.currentTime : 0;
      const liveDuration = activeVideoEl && !isNaN(activeVideoEl.duration) ? activeVideoEl.duration : 0;
      setPipVideo({
        courseId: currentCourse.id,
        courseTitle: currentCourse.title,
        lessonNum: activeL.num,
        lessonTitle: activeL.title,
        flatIndex: currentFlatIndex,
        poster: currentCourse.poster,
        url: activeL.url,
        currentTime: liveTime,
        duration: liveDuration
      });
    }
    setCurrentCourse(null);
    setFlatLessons([]);
    setCurrentFlatIndex(0);
    setShouldAutoplayVideo(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isVideoPlaying, currentCourse, flatLessons, currentFlatIndex]);

  // Play specific lesson (explicit user action: starts video playback immediately)
  const playLesson = useCallback((flatIndex) => {
    if (!flatLessons || flatIndex < 0 || flatIndex >= flatLessons.length) return;
    playUiClick();
    setCurrentFlatIndex(flatIndex);
    setShouldAutoplayVideo(true); // User explicitly selected this lesson to play!

    const lesson = flatLessons[flatIndex];
    if (currentCourse && lesson) {
      saveStoredBatchLastWatched(currentCourse.id, flatIndex);
      const resume = {
        courseId: currentCourse.id,
        courseTitle: currentCourse.title,
        lessonNum: lesson.num,
        lessonTitle: lesson.title,
        flatIndex: flatIndex,
        poster: currentCourse.poster
      };
      setResumeData(resume);
      saveStoredResume(resume);
    }
  }, [flatLessons, currentCourse]);

  const nextLesson = useCallback(() => {
    if (currentFlatIndex < flatLessons.length - 1) {
      playLesson(currentFlatIndex + 1);
    }
  }, [currentFlatIndex, flatLessons, playLesson]);

  const prevLesson = useCallback(() => {
    if (currentFlatIndex > 0) {
      playLesson(currentFlatIndex - 1);
    }
  }, [currentFlatIndex, playLesson]);

  // Toggle single lesson completion
  const toggleLessonComplete = useCallback((lessonNum) => {
    if (!currentCourse) return;
    const courseId = currentCourse.id;
    const currentCompleted = progressData[courseId]?.completedLessons || [];
    const isCompleted = currentCompleted.includes(lessonNum);

    saveLessonProgress(courseId, lessonNum, !isCompleted);
    setProgressData(getStoredProgress());
    playUiClick();

    if (!isCompleted) {
      showToast('Lesson marked as completed!');
    }
  }, [currentCourse, progressData, showToast]);

  // Toggle entire module completion (Mark full module done or undone)
  const toggleModuleComplete = useCallback((lessonNums) => {
    if (!currentCourse || !Array.isArray(lessonNums) || lessonNums.length === 0) return;
    const courseId = currentCourse.id;
    const normalizedNums = lessonNums.filter(n => n !== undefined && n !== null);
    if (normalizedNums.length === 0) return;

    const currentCompleted = new Set(progressData[courseId]?.completedLessons || []);
    const isAllDone = normalizedNums.every(num => currentCompleted.has(num));
    const shouldComplete = !isAllDone;

    const updatedSet = new Set(currentCompleted);
    normalizedNums.forEach(num => {
      if (shouldComplete) {
        updatedSet.add(num);
      } else {
        updatedSet.delete(num);
      }
    });

    const fallbackNext = {
      ...progressData,
      [courseId]: {
        ...(progressData[courseId] || { lastFlatIndex: 0 }),
        completedLessons: Array.from(updatedSet),
        lastUpdated: Date.now()
      }
    };

    const saved = saveModuleProgress(courseId, normalizedNums, shouldComplete);
    setProgressData(saved || fallbackNext);

    if (shouldComplete) {
      playSuccessChime();
      showToast(`Module completed (${normalizedNums.length} lectures)!`);
    } else {
      playUiClick();
      showToast('Module marked as incomplete.');
    }
  }, [currentCourse, progressData, showToast]);

  // Export User Data Backup (JSON download)
  const exportUserDataBackup = useCallback(() => {
    playUiClick();
    const ok = exportBackupData();
    if (ok) {
      playSuccessChime();
      showToast('Progress backup downloaded (.json)!');
    } else {
      showToast('Could not export backup.');
    }
  }, [showToast]);

  // Import User Data Backup (JSON restore)
  const importUserDataBackup = useCallback((fileOrJson) => {
    playUiClick();
    const processContent = (content) => {
      const res = importBackupData(content);
      if (res.success) {
        setProgressData(getStoredProgress());
        setResumeData(getStoredResume());
        setContinueLearningList(getContinueLearningList());
        const newTheme = localStorage.getItem('unlocked_theme') || 'cyber-amber';
        const newThemeIdx = THEME_CYCLE.indexOf(newTheme);
        if (newThemeIdx !== -1) setThemeIndex(newThemeIdx);
        setTheme(newTheme);
        setIsAutoTheme(localStorage.getItem('unlocked_auto_theme') !== 'false');
        setCurriculumPreferenceState(localStorage.getItem('unlocked_curriculum_pref') || 'always');
        const restoredSeek = parseInt(localStorage.getItem('unlocked_seek_step'), 10);
        setSeekStepSecondsState([5, 10, 15, 30, 60].includes(restoredSeek) ? restoredSeek : 5);
        setPlaybackSpeed(getStoredSpeed());
        if (localStorage.getItem('unlocked_speed') || localStorage.getItem('apna_preferred_playback_speed')) {
          setPlaybackSpeed(getStoredSpeed());
        }
        playSuccessChime();
        showToast(`Backup restored! (${res.stats.totalCompleted} lectures finished)`);
      } else {
        showToast(`Import failed: ${res.error}`);
      }
    };

    if (typeof fileOrJson === 'string') {
      processContent(fileOrJson);
    } else if (fileOrJson instanceof File) {
      const reader = new FileReader();
      reader.onload = (e) => processContent(e.target.result);
      reader.onerror = () => showToast('Could not read selected backup file.');
      reader.readAsText(fileOrJson);
    }
  }, [showToast]);

  // Update speed
  const changeSpeed = useCallback((newSpeed) => {
    const s = Math.min(Math.max(parseFloat(newSpeed.toFixed(2)), 0.25), 4.0);
    setPlaybackSpeed(s);
    saveStoredSpeed(s);
  }, []);

  // Global Keyboard Shortcuts (Ctrl+K, Cmd+K, Escape)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setCmdInitialQuery('');
        setIsCmdOpen(prev => !prev);
      }
      if (e.key === 'Escape' && isCmdOpen) {
        setIsCmdOpen(false);
        setCmdInitialQuery('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCmdOpen]);

  const value = useMemo(() => ({
    theme,
    themeIndex,
    isAutoTheme,
    toggleAutoTheme,
    selectThemeManual,
    isPageVisible,
    isFullscreenActive,
    THEME_CYCLE,
    changeTheme,
    isAuthenticated,
    currentUser,
    loginGuest,
    loginUser,
    logout,
    showLoginModal,
    setShowLoginModal,
    coursesMeta,
    isLoadingMeta,
    selectedCategory,
    setSelectedCategory,
    catalogSearch,
    setCatalogSearch,
    currentCourse,
    isLoadingCourse,
    flatLessons,
    currentFlatIndex,
    openCourse,
    closeCourse,
    playLesson,
    nextLesson,
    prevLesson,
    playbackSpeed,
    changeSpeed,
    audioBoost,
    setAudioBoost,
    resumeData,
    progressData,
    toggleLessonComplete,
    toggleModuleComplete,
    exportUserDataBackup,
    importUserDataBackup,
    isCmdOpen,
    setIsCmdOpen,
    cmdInitialQuery,
    setCmdInitialQuery,
    openCommandPalette,
    toastMessage,
    toasts,
    dismissToast,
    showToast,
    continueLearningList,
    updatePlaybackSession,
    pipVideo,
    dockPiP,
    closePiP,
    isVideoPlaying,
    setIsVideoPlaying,
    shouldAutoplayVideo,
    setShouldAutoplayVideo,
    curriculumPreference,
    setCurriculumPreference,
    isCurriculumManualOpen,
    setIsCurriculumManualOpen,
    toggleCurriculum,
    seekStepSeconds,
    setSeekStepSeconds,
    isSupportModalOpen,
    setIsSupportModalOpen
  }), [
    theme,
    themeIndex,
    isAutoTheme,
    toggleAutoTheme,
    selectThemeManual,
    isPageVisible,
    isFullscreenActive,
    changeTheme,
    isAuthenticated,
    currentUser,
    loginGuest,
    loginUser,
    logout,
    showLoginModal,
    coursesMeta,
    isLoadingMeta,
    selectedCategory,
    catalogSearch,
    currentCourse,
    isLoadingCourse,
    flatLessons,
    currentFlatIndex,
    openCourse,
    closeCourse,
    playLesson,
    nextLesson,
    prevLesson,
    playbackSpeed,
    changeSpeed,
    audioBoost,
    resumeData,
    progressData,
    toggleLessonComplete,
    toggleModuleComplete,
    exportUserDataBackup,
    importUserDataBackup,
    isCmdOpen,
    cmdInitialQuery,
    openCommandPalette,
    toastMessage,
    toasts,
    dismissToast,
    showToast,
    continueLearningList,
    updatePlaybackSession,
    pipVideo,
    dockPiP,
    closePiP,
    isVideoPlaying,
    shouldAutoplayVideo,
    curriculumPreference,
    setCurriculumPreference,
    isCurriculumManualOpen,
    toggleCurriculum,
    seekStepSeconds,
    setSeekStepSeconds,
    isSupportModalOpen,
    setIsSupportModalOpen
  ]);

  return <CourseContext.Provider value={value}>{children}</CourseContext.Provider>;
};

export const useCourse = () => {
  const context = useContext(CourseContext);
  if (!context) throw new Error('useCourse must be used within CourseProvider');
  return context;
};
