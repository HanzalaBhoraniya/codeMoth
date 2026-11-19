import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { PlayerSplitView } from '../Player/PlayerSplitView';
import { CurriculumSidebar } from './CurriculumSidebar';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

export const CourseDetailView = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentCourse,
    isLoadingCourse,
    closeCourse,
    flatLessons,
    currentFlatIndex,
    playLesson,
    nextLesson,
    prevLesson,
    toggleBookmark,
    bookmarks,
    toggleLessonComplete,
    progressData,
    showToast,
    splitView,
    setSplitView,
    isVideoPlaying,
    curriculumPreference,
    isCurriculumManualOpen,
    toggleCurriculum
  } = useCourse();

  const [downloadProgress, setDownloadProgress] = useState(null);
  const downloadAbortRef = useRef(null);
  const [showExternalModal, setShowExternalModal] = useState(false);

  // 1. URL -> State synchronization (on load or browser Back/Forward)
  const isInitialSyncDone = useRef(false);
  useEffect(() => {
    if (!flatLessons || flatLessons.length === 0) return;
    const lessonParam = searchParams.get('lesson');
    const tabParam = searchParams.get('tab');

    if (lessonParam && !isInitialSyncDone.current) {
      const foundIdx = flatLessons.findIndex(l => String(l.num) === String(lessonParam));
      if (foundIdx !== -1 && foundIdx !== currentFlatIndex) {
        playLesson(foundIdx);
      }
    }

    if (tabParam && !isInitialSyncDone.current) {
      if (tabParam === 'code' && splitView !== 'split-code') setSplitView('split-code');
      else if (splitView !== 'video-only') setSplitView('video-only');
    }
    isInitialSyncDone.current = true;
  }, [flatLessons]);

  // 2. State -> URL synchronization (keeps URL live without refreshing or adding history clutter)
  useEffect(() => {
    if (!currentCourse || !flatLessons[currentFlatIndex]) return;
    const activeLesson = flatLessons[currentFlatIndex];
    const currentLessonParam = searchParams.get('lesson');
    const currentTabParam = searchParams.get('tab');

    const targetTab = splitView === 'split-code' ? 'code' : 'video';

    if (currentLessonParam !== String(activeLesson.num) || currentTabParam !== targetTab) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('lesson', String(activeLesson.num));
      nextParams.set('tab', targetTab);
      setSearchParams(nextParams, { replace: true });
    }
  }, [currentCourse?.id, currentFlatIndex, splitView]);

  // Always scroll window to top when course changes (unconditionally declared at top level)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [currentCourse?.id]);

  const handleBack = () => {
    playUiClick();
    closeCourse();
    navigate('/');
  };

  const currentLesson = flatLessons[currentFlatIndex] || null;
  const isPdf = currentLesson?.type === 'pdf' || (currentLesson?.url && (currentLesson.url.toLowerCase().includes('.pdf') || currentLesson.url.includes('/unlock/file') || currentLesson.url.includes('drive.google.com')));

  // Code Playground requires full immersion with zero curriculum distraction
  const isCodePlayground = splitView === 'split-code';

  // Determine if curriculum should be visible
  const isCurriculumVisible = useMemo(() => {
    if (isCodePlayground) return false;
    // On mobile devices (<= 768px), the curriculum is ALWAYS visible below the video (like YouTube playlist)
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      return true;
    }
    if (isCurriculumManualOpen !== null) return isCurriculumManualOpen;
    if (curriculumPreference === 'always') return true;
    if (curriculumPreference === 'hidden') return false;
    // Default 'auto': hide while playing, slide back in when paused
    return !isVideoPlaying;
  }, [isCodePlayground, isCurriculumManualOpen, curriculumPreference, isVideoPlaying]);

  // Download particular lecture video with clean title and .mp4 extension
  const handleDownloadVideo = async () => {
    if (!currentLesson || !currentLesson.url || isPdf) return;
    playUiClick();

    // If download is already in progress, clicking acts as cancel
    if (downloadAbortRef.current) {
      downloadAbortRef.current.abort();
      downloadAbortRef.current = null;
      setDownloadProgress(null);
      showToast('Download cancelled');
      return;
    }

    const sanitizedTitle = (currentLesson.title || 'lecture').replace(/[^\w\s.-]/g, '_').trim();
    const fileName = `${String(currentLesson.num).padStart(2, '0')}. ${sanitizedTitle}.mp4`;

    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setDownloadProgress(0);
    showToast(`Initiating download: "${fileName}"...`);

    try {
      const response = await fetch(currentLesson.url, { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const contentLength = response.headers.get('content-length');
      const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;

      if (response.body && totalBytes > 0) {
        const reader = response.body.getReader();
        let receivedBytes = 0;
        const chunks = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          receivedBytes += value.length;
          const pct = Math.round((receivedBytes / totalBytes) * 100);
          setDownloadProgress(pct);
        }

        const blob = new Blob(chunks, { type: 'video/mp4' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
        showToast(`Download complete: "${fileName}"`);
      } else {
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
        showToast(`Download complete: "${fileName}"`);
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        showToast('Download cancelled');
        return;
      }
      console.warn('Direct stream download fallback:', err);
      // Fallback: trigger browser download or open in new tab if CORS prevents blob fetch
      const a = document.createElement('a');
      a.href = currentLesson.url;
      a.download = fileName;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Stream download initiated for "${fileName}"`);
    } finally {
      downloadAbortRef.current = null;
      setDownloadProgress(null);
    }
  };

  // Generate .m3u playlist on explicit user request only (NO auto-download spam)
  const handleDownloadM3U = () => {
    if (!currentLesson || !currentLesson.url) return;
    playUiClick();
    setShowExternalModal(false);
    const sanitizedTitle = (currentLesson.title || 'lecture').replace(/[^\w\s.-]/g, '_').trim();
    const fileName = `${String(currentLesson.num).padStart(2, '0')}. ${sanitizedTitle}.m3u`;
    const m3uContent = `#EXTM3U\n#EXTINF:-1,${currentLesson.title}\n${currentLesson.url}\n`;
    const blob = new Blob([m3uContent], { type: 'audio/x-mpegurl;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
    showToast(`Playlist "${fileName}" downloaded.`);
  };

  // Copy Direct Network Stream URL
  const handleCopyStreamUrl = () => {
    if (!currentLesson || !currentLesson.url) return;
    playUiClick();
    setShowExternalModal(false);
    navigator.clipboard.writeText(currentLesson.url);
    showToast(`Stream URL copied! Paste in VLC (Ctrl+N) or use Pop-Out PiP`);
  };

  // Launch directly via registered VLC protocol
  const handleLaunchVLC = () => {
    if (!currentLesson || !currentLesson.url) return;
    playUiClick();
    setShowExternalModal(false);
    showToast(`Launching in VLC Media Player...`);
    try {
      const protoLink = document.createElement('a');
      protoLink.href = `vlc://${currentLesson.url}`;
      protoLink.style.display = 'none';
      document.body.appendChild(protoLink);
      protoLink.click();
      setTimeout(() => document.body.removeChild(protoLink), 500);
    } catch (err) {
      console.warn('VLC protocol launch error:', err);
    }
  };

  // Launch directly via registered PotPlayer protocol
  const handleLaunchPotPlayer = () => {
    if (!currentLesson || !currentLesson.url) return;
    playUiClick();
    setShowExternalModal(false);
    showToast(`Launching in PotPlayer...`);
    try {
      const protoLink = document.createElement('a');
      protoLink.href = `potplayer://${currentLesson.url}`;
      protoLink.style.display = 'none';
      document.body.appendChild(protoLink);
      protoLink.click();
      setTimeout(() => document.body.removeChild(protoLink), 500);
    } catch (err) {
      console.warn('PotPlayer launch error:', err);
    }
  };

  // Handle External Player action (copy URL + attempt protocol launch + open modal with options)
  const handleExternalClick = () => {
    if (!currentLesson || !currentLesson.url) return;
    playUiClick();

    // 1. Copy direct stream URL to clipboard
    try {
      navigator.clipboard.writeText(currentLesson.url);
    } catch (_) {}

    // 2. Clear toast notification
    showToast('Stream URL copied! Paste in VLC (Ctrl+N) or use Pop-Out PiP');

    // 3. Open External Player options modal
    setShowExternalModal(true);
  };

  if (isLoadingCourse) {
    return (
      <div className="course-detail-skeleton-stage">
        {/* Top Breadcrumb Skeleton */}
        <div className="skeleton-breadcrumbs-bar">
          <div className="skeleton-shimmer-box" style={{ width: '160px', height: '36px', borderRadius: '10px' }} />
          <div className="skeleton-shimmer-box" style={{ width: '280px', height: '20px', borderRadius: '6px' }} />
        </div>

        {/* Player & Curriculum Split Skeleton */}
        <div className="skeleton-stage-split">
          <div className="skeleton-player-column">
            <div className="skeleton-shimmer-box" style={{ width: '240px', height: '38px', borderRadius: '999px', marginBottom: '16px' }} />
            <div className="skeleton-shimmer-box skeleton-video-canvas" />
            <div className="skeleton-video-info-bar">
              <div className="skeleton-shimmer-box" style={{ width: '300px', height: '22px', borderRadius: '6px' }} />
              <div className="skeleton-shimmer-box" style={{ width: '120px', height: '34px', borderRadius: '8px' }} />
            </div>
          </div>

          <div className="skeleton-curriculum-column">
            <div className="skeleton-shimmer-box" style={{ width: '100%', height: '52px', borderRadius: '12px', marginBottom: '12px' }} />
            <div className="skeleton-shimmer-box" style={{ width: '100%', height: '38px', borderRadius: '8px', marginBottom: '12px' }} />
            {[...Array(6)].map((_, i) => (
              <div key={i} className="skeleton-shimmer-box" style={{ width: '100%', height: '44px', borderRadius: '8px', marginBottom: '8px' }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!currentCourse) {
    return (
      <div className="course-not-found-screen" style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px',
        textAlign: 'center'
      }}>
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '16px',
          padding: '36px 40px',
          maxWidth: '480px'
        }}>
          <Icon name="layers" size={36} className="text-dim" style={{ marginBottom: '16px' }} />
          <h2 style={{ fontSize: '20px', marginBottom: '8px', color: 'var(--text-main)' }}>Course Not Selected</h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            Please select a course from the catalog to view lectures and the interactive editor.
          </p>
          <button
            onClick={handleBack}
            className="btn-cyber-primary"
            style={{
              padding: '10px 20px',
              borderRadius: '10px',
              background: 'var(--accent-primary)',
              color: '#020617',
              border: 'none',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Explore Catalog
          </button>
        </div>
      </div>
    );
  }

  const isBookmarked = currentLesson && bookmarks.some(
    b => b.courseId === currentCourse.id && b.lessonNum === currentLesson.num
  );
  const isCompleted = currentLesson && progressData[currentCourse.id]?.completedLessons?.includes(currentLesson.num);

  return (
    <div className="course-view-root">
      {/* DUAL WORKSPACE LAYOUT (PLAYER + SIDEBAR) */}
      <div className={`learning-workspace-grid ${isCurriculumVisible ? 'with-curriculum' : 'curriculum-hidden'}`}>
        {/* PLAYER & DEV TOOLS STAGE */}
        <div className="learning-main-stage">
          <PlayerSplitView />

          {/* MINIMALIST LESSON DETAILS & ACTION HUD */}
          <div className="lesson-action-hud minimalist-hud">
            <div className="lesson-hud-left">
              <span className="hud-module-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Icon name="folder" size={13} />
                <span>{currentLesson?.sectionTitle || 'Current Module'}</span>
              </span>
              <h2 className="hud-lesson-title">
                {currentLesson ? `${String(currentLesson.num).padStart(2, '0')}. ${currentLesson.title}` : 'Lecture'}
              </h2>
            </div>

            <div className="lesson-hud-right">
              {/* Prev / Next Steppers */}
              <div className="hud-steppers-group">
                <button
                  type="button"
                  className="btn-stepper"
                  disabled={currentFlatIndex === 0}
                  onClick={() => {
                    playUiClick();
                    prevLesson();
                  }}
                  title="Previous Lecture"
                >
                  <Icon name="skip-back" size={13} />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  className="btn-stepper primary"
                  disabled={currentFlatIndex >= flatLessons.length - 1}
                  onClick={() => {
                    playUiClick();
                    if (currentLesson && currentCourse) {
                      const isDone = (progressData?.[currentCourse.id]?.completedLessons || []).includes(currentLesson.num);
                      if (!isDone) {
                        toggleLessonComplete(currentLesson.num);
                      }
                    }
                    nextLesson();
                  }}
                  title="Next Lecture"
                >
                  <span>Next</span>
                  <Icon name="skip-forward" size={13} />
                </button>
              </div>

              {/* Play in External Player (VLC / PotPlayer) - Desktop Only */}
              {!isPdf && currentLesson?.url && (
                <button
                  className="btn-hud-action desktop-only-action"
                  onClick={handleExternalClick}
                  title="Run video in external player (VLC, PotPlayer, MPV)"
                >
                  <Icon name="external-link" size={14} />
                  <span>External</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* CURRICULUM ACCORDION SIDEBAR */}
        {isCurriculumVisible && (
          <aside className="learning-sidebar-stage slide-in-curriculum">
            <CurriculumSidebar />
          </aside>
        )}
      </div>

      {/* EXTERNAL PLAYER MODAL */}
      {showExternalModal && (
        <div className="modal-backdrop-cyber" onClick={() => setShowExternalModal(false)}>
          <div className="cyber-dialog-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="dialog-header">
              <div className="dialog-title">
                <Icon name="external-link" size={16} />
                <span>EXTERNAL VIDEO PLAYER</span>
              </div>
              <button className="btn-close-dialog" onClick={() => setShowExternalModal(false)}>
                <Icon name="x" size={16} />
              </button>
            </div>

            <div style={{ padding: '20px', color: 'var(--text-secondary)', fontSize: '13px', lineHeight: 1.6 }}>
              <div style={{
                background: 'rgba(56, 189, 248, 0.06)',
                border: '1px solid rgba(56, 189, 248, 0.2)',
                borderRadius: '10px',
                padding: '12px 14px',
                marginBottom: '16px',
                color: 'var(--text-main)'
              }}>
                <div style={{ fontWeight: 700, marginBottom: '4px', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Icon name="clapperboard" size={15} />
                  <span>Stream in your preferred desktop media player</span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Play natively in <strong>VLC Media Player, PotPlayer, MPV, KMPlayer</strong> with zero browser overhead.
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* Method 1: Copy Stream URL */}
                <button
                  type="button"
                  className="btn-cyber-primary"
                  onClick={handleCopyStreamUrl}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    cursor: 'pointer'
                  }}
                >
                  <Icon name="copy" size={16} />
                  <span>Copy Stream URL (Paste in VLC with Ctrl+N)</span>
                </button>

                {/* Method 2: Launch in VLC */}
                <button
                  type="button"
                  className="btn-tool-minimal"
                  onClick={handleLaunchVLC}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '13px'
                  }}
                >
                  <Icon name="play" size={14} />
                  <span>Launch in VLC Media Player Protocol</span>
                </button>

                {/* Method 3: Launch in PotPlayer */}
                <button
                  type="button"
                  className="btn-tool-minimal"
                  onClick={handleLaunchPotPlayer}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '13px'
                  }}
                >
                  <Icon name="play" size={14} />
                  <span>Launch in PotPlayer Protocol</span>
                </button>

                {/* Method 4: Optional .m3u Playlist Download */}
                <button
                  type="button"
                  className="btn-tool-minimal"
                  onClick={handleDownloadM3U}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    color: 'var(--text-dim)'
                  }}
                >
                  <Icon name="download" size={14} />
                  <span>Download .M3U Playlist File</span>
                </button>
              </div>
            </div>

            <div className="dialog-footer">
              <button className="btn-tool-minimal" onClick={() => setShowExternalModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
