import React, { useEffect, useState, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useParams, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CourseProvider, useCourse } from './context/CourseContext';
import { HamburgerMenu } from './Components/Navigation/HamburgerMenu';
import { HeroBanner } from './Components/Catalog/HeroBanner';
import { CourseGrid } from './Components/Catalog/CourseGrid';
import { Toast } from './Components/Common/Toast';
import { ErrorBoundary } from './Components/Common/ErrorBoundary';
import { Icon } from './Components/Common/Icons';
import { KeyboardController } from './Components/Common/KeyboardController';

const CourseDetailView = lazy(() => import('./Components/Course/CourseDetailView').then(m => ({ default: m.CourseDetailView })));
const SettingsView = lazy(() => import('./Components/Settings/SettingsView').then(m => ({ default: m.SettingsView })));
const KeyboardShortcutsView = lazy(() => import('./Components/Shortcuts/KeyboardShortcutsView').then(m => ({ default: m.KeyboardShortcutsView })));
const CommandPalette = lazy(() => import('./Components/Search/CommandPalette').then(m => ({ default: m.CommandPalette })));
const loadSupportModal = () => import('./Components/Common/SupportModal').then(m => ({ default: m.SupportModal }));
const SupportModal = lazy(loadSupportModal);

function formatPipTime(seconds) {
  if (!seconds || isNaN(seconds)) return '00:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function FloatingPiPPlayer() {
  const navigate = useNavigate();
  const { pipVideo, closePiP, openCourse, updatePlaybackSession } = useCourse();
  const videoRef = useRef(null);
  const timelineRef = useRef(null);
  const hasSeekedInitialRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isControlsVisible, setIsControlsVisible] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);

  useEffect(() => {
    hasSeekedInitialRef.current = false;
  }, [pipVideo?.url]);

  if (!pipVideo) return null;

  const handleExpand = () => {
    // Preserve current playback session timestamp in nested format read by getStoredPlaybackSessions()
    const resumeTime = videoRef.current && !isNaN(videoRef.current.currentTime)
      ? videoRef.current.currentTime
      : (currentTime || pipVideo.currentTime || 0);
    const resumeDuration = (videoRef.current && !isNaN(videoRef.current.duration) && videoRef.current.duration > 0)
      ? videoRef.current.duration
      : (duration || pipVideo.duration || 0);

    if (pipVideo.courseId && pipVideo.lessonNum !== undefined) {
      updatePlaybackSession({
        courseId: pipVideo.courseId,
        courseTitle: pipVideo.courseTitle || '',
        lessonNum: pipVideo.lessonNum,
        lessonTitle: pipVideo.lessonTitle || '',
        flatIndex: pipVideo.flatIndex ?? 0,
        poster: pipVideo.poster || '',
        currentTime: resumeTime,
        duration: resumeDuration
      });
    }
    const wasPlaying = videoRef.current ? !videoRef.current.paused : isPlaying;
    openCourse(pipVideo.courseId, pipVideo.flatIndex, pipVideo.lessonNum, wasPlaying);
    navigate(`/course/${pipVideo.courseId}?lesson=${pipVideo.lessonNum}`);
    closePiP();
  };

  const togglePlay = (e) => {
    if (e) e.stopPropagation();
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
    } else {
      videoRef.current.pause();
    }
  };

  const toggleMute = (e) => {
    if (e) e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  const seekRelative = (delta, e) => {
    if (e) e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.min(Math.max(videoRef.current.currentTime + delta, 0), duration || Infinity);
  };

  const handleTimelineSeek = (clientX) => {
    if (!timelineRef.current || !videoRef.current || !duration) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    videoRef.current.currentTime = ratio * duration;
    setCurrentTime(ratio * duration);
  };

  const handlePointerDown = (e) => {
    e.stopPropagation();
    setIsScrubbing(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    handleTimelineSeek(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    handleTimelineSeek(e.clientX);
  };

  const handlePointerUp = (e) => {
    if (isScrubbing) {
      setIsScrubbing(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (_) {}
    }
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      className="floating-pip-dock"
      onMouseEnter={() => setIsControlsVisible(true)}
      onMouseLeave={() => { if (!isScrubbing) setIsControlsVisible(false); }}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'k') { e.preventDefault(); togglePlay(); }
        else if (e.key === 'm') { e.preventDefault(); toggleMute(); }
        else if (e.key === 'ArrowLeft' || e.key === 'j') { e.preventDefault(); seekRelative(-10); }
        else if (e.key === 'ArrowRight' || e.key === 'l') { e.preventDefault(); seekRelative(10); }
      }}
    >
      <div className="pip-header">
        <div className="pip-title-row">
          <span className="pip-pulse-dot" />
          <span className="pip-title-text" title={pipVideo.lessonTitle}>
            {pipVideo.lessonNum ? `${String(pipVideo.lessonNum).padStart(2, '0')}. ` : ''}{pipVideo.lessonTitle}
          </span>
        </div>
        <div className="pip-actions-row">
          <button
            type="button"
            className="btn-pip-toggle-play"
            onClick={togglePlay}
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
          >
            <Icon name={isPlaying ? 'pause' : 'play'} size={13} />
          </button>
          <button
            type="button"
            className="btn-pip-expand"
            onClick={handleExpand}
            title="Restore full course view"
            aria-label="Expand mini player"
          >
            <Icon name="maximize" size={13} />
          </button>
          <button
            type="button"
            className="btn-pip-close"
            onClick={closePiP}
            title="Close mini player"
            aria-label="Close mini player"
          >
            <Icon name="x" size={13} />
          </button>
        </div>
      </div>

      <div className="pip-video-container" onClick={togglePlay} onDoubleClick={handleExpand}>
        <video
          ref={videoRef}
          src={pipVideo.url}
          autoPlay
          playsInline
          className="pip-media-el"
          onTimeUpdate={() => {
            if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
          }}
          onLoadedMetadata={() => {
            if (videoRef.current) {
              setDuration(videoRef.current.duration);
              setIsMuted(videoRef.current.muted);
              if (!hasSeekedInitialRef.current && pipVideo.currentTime > 0) {
                hasSeekedInitialRef.current = true;
                const safeTarget = Math.min(pipVideo.currentTime, Math.max(0, videoRef.current.duration - 0.5));
                videoRef.current.currentTime = safeTarget;
                setCurrentTime(safeTarget);
              }
            }
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onCanPlay={() => setIsBuffering(false)}
        />

        {/* LOADING SPINNER OVERLAY */}
        {isBuffering && (
          <div className="pip-buffering-overlay">
            <div className="pip-spinner-ring" />
          </div>
        )}

        {/* CENTER PLAY BADGE WHEN PAUSED */}
        {!isPlaying && !isBuffering && (
          <div className="pip-center-badge" onClick={togglePlay} title="Play">
            <Icon name="play" size={20} />
          </div>
        )}

        {/* CUSTOM OVERLAY CONTROLS (VISIBLE ON HOVER OR PAUSED) */}
        <div
          className={`pip-custom-overlay ${isControlsVisible || !isPlaying || isScrubbing ? 'is-visible' : ''}`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* SCRUBBABLE PROGRESS TIMELINE */}
          <div
            ref={timelineRef}
            className="pip-timeline-track"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <div className="pip-timeline-fill" style={{ width: `${progressPercent}%` }} />
            <div className="pip-timeline-thumb" style={{ left: `${progressPercent}%` }} />
          </div>

          {/* BOTTOM CONTROLS BAR */}
          <div className="pip-bottom-strip">
            <div className="pip-ctrl-left">
              <button
                type="button"
                className="pip-ctrl-btn"
                onClick={togglePlay}
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              >
                <Icon name={isPlaying ? 'pause' : 'play'} size={14} />
              </button>

              <button
                type="button"
                className="pip-ctrl-btn"
                onClick={(e) => seekRelative(-10, e)}
                title="Rewind 10s (J / Left)"
              >
                <Icon name="rotate-ccw" size={13} />
              </button>

              <button
                type="button"
                className="pip-ctrl-btn"
                onClick={(e) => seekRelative(10, e)}
                title="Forward 10s (L / Right)"
              >
                <Icon name="rotate-cw" size={13} />
              </button>

              <button
                type="button"
                className="pip-ctrl-btn"
                onClick={toggleMute}
                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
              >
                <Icon name={isMuted ? 'volume-x' : 'volume-2'} size={14} />
              </button>
            </div>

            <div className="pip-ctrl-right">
              <span className="pip-time-display">
                {formatPipTime(currentTime)} / {formatPipTime(duration)}
              </span>
              <button
                type="button"
                className="pip-ctrl-btn pip-expand-btn"
                onClick={handleExpand}
                title="Expand to Full View"
              >
                <Icon name="maximize" size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CatalogView() {
  const { categoryKey } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { selectedCategory, setSelectedCategory, currentCourse, closeCourse, setIsSupportModalOpen } = useCourse();

  // Synchronize category state with current URL route
  useEffect(() => {
    if (categoryKey) {
      if (selectedCategory !== categoryKey) setSelectedCategory(categoryKey);
    } else if (location.pathname === '/') {
      if (selectedCategory !== 'all') setSelectedCategory('all');
    }
  }, [categoryKey, location.pathname, selectedCategory, setSelectedCategory]);

  // Clean up course view if navigating directly to catalog
  useEffect(() => {
    if (currentCourse) {
      closeCourse();
    }
  }, [currentCourse, closeCourse]);

  // Preload SupportModal on idle so clicking Support feels instantaneous
  useEffect(() => {
    const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = schedule(() => {
      loadSupportModal().catch(() => {});
    });
    return () => cancel(id);
  }, []);

  return (
    <div className="catalog-flow-wrapper">
      <HeroBanner />
      <CourseGrid />

      {/* SUBTLE HOME FOOTER ATTRIBUTION (SYMMETRICALLY BALANCED & CENTERED) */}
      <footer className="catalog-footer-attribution">
        <div className="footer-author-text">
          <span>Built by</span>
          <a
            href="https://t.me/latens0x"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link footer-author-link author-handle"
          >
            @latens0x
          </a>
        </div>
        <span className="footer-sep desktop-only-inline">·</span>
        <div className="footer-links-cluster">
          <a
            href="https://t.me/timepass37"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            <Icon name="telegram" size={13} />
            <span>Telegram Community</span>
          </a>
          <span className="footer-sep desktop-only-inline">·</span>
          <button
            type="button"
            className="footer-link-btn"
            onMouseEnter={() => { loadSupportModal().catch(() => {}); }}
            onFocus={() => { loadSupportModal().catch(() => {}); }}
            onClick={() => {
              setIsSupportModalOpen(true);
            }}
          >
            <Icon name="donate" size={13} />
            <span>Support</span>
          </button>
          <span className="footer-sep desktop-only-inline">·</span>
          <button
            type="button"
            className="footer-link-btn footer-shortcuts-btn"
            onClick={() => navigate('/shortcuts')}
            title="Keyboard shortcuts (?)"
          >
            <Icon name="keyboard" size={13} />
            <span>Shortcuts (?)</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

function CourseRouteView() {
  const { courseId } = useParams();
  const [searchParams] = useSearchParams();
  const { currentCourse, openCourse } = useCourse();
  const lastAttemptedCourseRef = useRef(null);

  useEffect(() => {
    if (!courseId) return;
    if (currentCourse && currentCourse.id === courseId) {
      lastAttemptedCourseRef.current = courseId;
      return;
    }
    if (lastAttemptedCourseRef.current === courseId) return;
    lastAttemptedCourseRef.current = courseId;
    const lessonParam = searchParams.get('lesson');
    openCourse(courseId, null, lessonParam);
  }, [courseId, currentCourse, openCourse, searchParams]);

  return (
    <ErrorBoundary onReset={() => { window.location.href = '/'; }}>
      <CourseDetailView />
    </ErrorBoundary>
  );
}

function RouteFallback() {
  return (
    <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="pip-spinner-ring" />
    </div>
  );
}

function AppContent() {
  const { isCmdOpen, isSupportModalOpen } = useCourse();
  return (
    <div className="app-layout-root">
      {/* FLOATING TOP-LEFT HAMBURGER & CATEGORY DRAWER */}
      <HamburgerMenu />

      {/* MAIN VIEWPORT WITH CLIENT-SIDE FRONTEND ROUTING */}
      <main className="main-viewport-content full-width">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<CatalogView />} />
            <Route path="/category/:categoryKey" element={<CatalogView />} />
            <Route path="/settings" element={<SettingsView />} />
            <Route path="/shortcuts" element={<KeyboardShortcutsView />} />
            <Route path="/course/:courseId" element={<CourseRouteView />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      {/* FLOATING MODALS & OVERLAYS (LAZY-MOUNTED ON DEMAND) */}
      {isCmdOpen && (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      )}
      <Toast />
      <FloatingPiPPlayer />
      <KeyboardController />
      {isSupportModalOpen && (
        <Suspense fallback={null}>
          <SupportModal />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary onReset={() => { window.location.href = '/'; }}>
      <CourseProvider>
        <AppContent />
      </CourseProvider>
    </ErrorBoundary>
  );
}
