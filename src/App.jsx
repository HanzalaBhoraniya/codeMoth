import React, { useEffect, useState, useRef } from 'react';
import { Routes, Route, Navigate, useParams, useLocation, useNavigate } from 'react-router-dom';
import { CourseProvider, useCourse } from './context/CourseContext';
import { HamburgerMenu } from './Components/Navigation/HamburgerMenu';
import { HeroBanner } from './Components/Catalog/HeroBanner';
import { CourseGrid } from './Components/Catalog/CourseGrid';
import { CourseDetailView } from './Components/Course/CourseDetailView';
import { SettingsView } from './Components/Settings/SettingsView';
import { KeyboardShortcutsView } from './Components/Shortcuts/KeyboardShortcutsView';
import { CommandPalette } from './Components/Search/CommandPalette';
import { Toast } from './Components/Common/Toast';
import { ErrorBoundary } from './Components/Common/ErrorBoundary';
import { Icon } from './Components/Common/Icons';
import { SupportModal } from './Components/Common/SupportModal';
import { playUiClick } from './utils/audio';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';

function formatPipTime(seconds) {
  if (!seconds || isNaN(seconds)) return '00:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function FloatingPiPPlayer() {
  const navigate = useNavigate();
  const { pipVideo, closePiP, openCourse } = useCourse();
  const videoRef = useRef(null);
  const timelineRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isControlsVisible, setIsControlsVisible] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);

  if (!pipVideo) return null;

  const handleExpand = () => {
    // Preserve current playback session timestamp so full view resumes seamlessly
    if (videoRef.current && pipVideo.courseId && pipVideo.lessonNum) {
      try {
        const stored = JSON.parse(localStorage.getItem('unlocked_playback_sessions') || '{}');
        stored[`${pipVideo.courseId}:${pipVideo.lessonNum}`] = {
          currentTime: videoRef.current.currentTime,
          duration: videoRef.current.duration || duration,
          lastPlayedAt: Date.now()
        };
        localStorage.setItem('unlocked_playback_sessions', JSON.stringify(stored));
      } catch (_) {}
    }
    openCourse(pipVideo.courseId, pipVideo.flatIndex);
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
          <button className="btn-pip-expand" onClick={handleExpand} title="Restore full course view">
            <Icon name="maximize" size={13} />
          </button>
          <button className="btn-pip-close" onClick={closePiP} title="Close mini player">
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
  const { selectedCategory, setSelectedCategory, currentCourse, closeCourse, setIsSupportModalOpen } = useCourse();

  // Synchronize category state with current URL route
  useEffect(() => {
    if (location.pathname === '/saved') {
      if (selectedCategory !== 'saved') setSelectedCategory('saved');
    } else if (categoryKey) {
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

  return (
    <div className="catalog-flow-wrapper">
      <HeroBanner />
      <CourseGrid />

      {/* SUBTLE HOME FOOTER ATTRIBUTION (SYMMETRICALLY BALANCED & CENTERED) */}
      <footer className="catalog-footer-attribution">
        <div className="footer-author-text">
          Built by{' '}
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
            onClick={() => {
              playUiClick();
              setIsSupportModalOpen(true);
            }}
          >
            <Icon name="donate" size={13} />
            <span>Support</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

function CourseRouteView() {
  const { courseId } = useParams();
  const { currentCourse, openCourse } = useCourse();

  useEffect(() => {
    if (courseId && (!currentCourse || currentCourse.id !== courseId)) {
      openCourse(courseId);
    }
  }, [courseId, currentCourse, openCourse]);

  return (
    <ErrorBoundary onReset={() => { window.location.href = '/'; }}>
      <CourseDetailView />
    </ErrorBoundary>
  );
}

function AppContent() {
  return (
    <div className="app-layout-root">
      {/* Pure High-Performance CSS Grid Background & Ambient Lighting */}
      <div className="bg-grid-overlay" />
      <div className="bg-ambient-orb orb-primary" />
      <div className="bg-ambient-orb orb-secondary" />

      {/* FLOATING TOP-LEFT HAMBURGER & CATEGORY DRAWER */}
      <HamburgerMenu />

      {/* MAIN VIEWPORT WITH CLIENT-SIDE FRONTEND ROUTING */}
      <main className="main-viewport-content full-width">
        <Routes>
          <Route path="/" element={<CatalogView />} />
          <Route path="/category/:categoryKey" element={<CatalogView />} />
          <Route path="/saved" element={<CatalogView />} />
          <Route path="/settings" element={<SettingsView />} />
          <Route path="/shortcuts" element={<KeyboardShortcutsView />} />
          <Route path="/course/:courseId" element={<CourseRouteView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* FLOATING MODALS & OVERLAYS */}
      <CommandPalette />
      <Toast />
      <FloatingPiPPlayer />
      <SupportModal />

      {/* VERCEL REAL-TIME ANALYTICS & SPEED INSIGHTS TRACKING */}
      <Analytics />
      <SpeedInsights />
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
