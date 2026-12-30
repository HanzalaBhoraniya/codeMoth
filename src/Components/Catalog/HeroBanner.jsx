import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';

const TRACKS = [
  'Data Structures & Algorithms',
  'Full-Stack Engineering',
  'AI & Machine Learning',
  'DevOps & System Design'
];

// Append clone of first track for seamless continuous loop
const SLIDES = [...TRACKS, TRACKS[0]];

export const HeroBanner = () => {
  const navigate = useNavigate();
  const searchInputRef = useRef(null);
  const textMeasureRefs = useRef([]);
  const {
    resumeData,
    continueLearningList,
    selectedCategory,
    openCourse,
    openCommandPalette,
    catalogSearch,
    setCatalogSearch,
    isPageVisible,
    isFullscreenActive
  } = useCourse();

  const isShelfVisible = (continueLearningList?.length || 0) > 0 && !catalogSearch && selectedCategory === 'all';
  const syncedResume = (continueLearningList && continueLearningList.length > 0) ? continueLearningList[0] : resumeData;

  const [index, setIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [trackWidths, setTrackWidths] = useState([]);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 768px)');
    const handleChange = (e) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const measureTrackWidths = useCallback(() => {
    const widths = TRACKS.map((_, i) => {
      const el = textMeasureRefs.current[i];
      return el ? Math.ceil(el.getBoundingClientRect().width) : 0;
    });
    if (widths.some((w) => w > 0)) {
      setTrackWidths(widths);
    }
  }, []);

  useLayoutEffect(() => {
    measureTrackWidths();
    let rafId = null;
    const handleResize = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measureTrackWidths);
    };
    window.addEventListener('resize', handleResize);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureTrackWidths).catch(() => {});
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [measureTrackWidths]);

  // Main interval: slides up to next track smoothly every 4.5s (pauses when hidden or fullscreen)
  useEffect(() => {
    if (!isPageVisible || isFullscreenActive) return;

    const timer = setInterval(() => {
      setIsTransitioning(true);
      setIndex((prev) => (prev >= TRACKS.length ? 1 : prev + 1));
    }, 4500);

    return () => clearInterval(timer);
  }, [isPageVisible, isFullscreenActive]);

  // When clone slide (index = 4) finishes sliding into view, silently reset to index 0
  useEffect(() => {
    if (index === TRACKS.length) {
      const resetTimer = setTimeout(() => {
        setIsTransitioning(false);
        setIndex(0);
      }, 620); // slightly after the 600ms transition finishes

      return () => clearTimeout(resetTimer);
    }
  }, [index]);

  // Press '/' to quickly focus the catalog search input
  useEffect(() => {
    const handleSlashFocus = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('.cmd-backdrop') || document.querySelector('.category-drawer-sidebar.open')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
      if (searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current.focus();
      }
    };
    const handleFocusSearchEvent = () => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
        searchInputRef.current.select();
      }
    };
    window.addEventListener('keydown', handleSlashFocus);
    window.addEventListener('codemoth:focus-catalog-search', handleFocusSearchEvent);
    return () => {
      window.removeEventListener('keydown', handleSlashFocus);
      window.removeEventListener('codemoth:focus-catalog-search', handleFocusSearchEvent);
    };
  }, []);

  const handleResume = () => {
    if (!syncedResume) return;
    openCourse(
      syncedResume.courseId,
      typeof syncedResume.flatIndex === 'number' ? syncedResume.flatIndex : null,
      syncedResume.lessonNum ?? null
    );
    navigate(`/course/${syncedResume.courseId}${syncedResume.lessonNum ? `?lesson=${syncedResume.lessonNum}` : ''}`);
  };

  const translateY = `${index * 1.8}em`;
  const activeTrackWidth = trackWidths[index % TRACKS.length];

  return (
    <section className="hero-minimalist hero-learning-first">
      {/* SUBTLE GPU-COMPOSITED HORIZON WASH (AUTO-SHIFTS WITH THEME) */}
      <div className="hero-horizon-wash" aria-hidden="true" />

      {/* HERO HEADLINE WITH CONTINUOUS VERTICAL SLIDING TRACK */}
      <div className="hero-headline-group">
        <h1 className="hero-slide-headline">
          <span className="hero-headline-static">Master</span>
          <span
            className="hero-scroll-slot"
            style={
              activeTrackWidth
                ? {
                    '--active-track-width': `${activeTrackWidth}px`,
                    transition: isTransitioning
                      ? 'width 0.6s cubic-bezier(0.16, 1, 0.3, 1)'
                      : 'none'
                  }
                : undefined
            }
          >
            <span
              className="hero-scroll-track"
              style={{
                transform: `translate3d(0, -${translateY}, 0)`,
                transition: isTransitioning
                  ? 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none'
              }}
            >
              {SLIDES.map((track, i) => (
                <span key={i} className="hero-scroll-item">
                  <span
                    className="hero-scroll-text"
                    ref={i < TRACKS.length ? (el) => { textMeasureRefs.current[i] = el; } : undefined}
                  >
                    {track}
                  </span>
                </span>
              ))}
            </span>
          </span>
        </h1>
        <div className="hero-track-progress" aria-hidden="true">
          <span key={index % TRACKS.length} className="hero-track-progress-fill" />
        </div>
      </div>

      {/* PRIMARY FOCUS: SLEEK SEARCH BAR IN DEAD CENTER */}
      <div className="hero-search-wrapper">
        <div className="hero-search-box hero-search-sheen">
          <div className="hero-search-icon-wrap">
            <Icon name="search" size={17} className="hero-search-icon" />
          </div>
          <input
            ref={searchInputRef}
            type="text"
            className="hero-search-input"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.blur();
                window.dispatchEvent(new CustomEvent('codemoth:focus-first-card'));
              } else if (e.key === 'Escape') {
                e.currentTarget.blur();
              }
            }}
            placeholder={isMobileViewport ? 'Search courses...' : 'Search courses... (press /)'}
            autoComplete="off"
            spellCheck="false"
          />
          {catalogSearch && (
            <button
              className="hero-search-clear-btn"
              onClick={() => setCatalogSearch('')}
              title="Clear search"
            >
              <Icon name="close" size={13} />
            </button>
          )}
          <button
            className="hero-search-cmd-badge"
            onClick={() => openCommandPalette(catalogSearch)}
            title="Search inside all 36,000+ lectures (Ctrl+K)"
          >
            <span className="cmd-badge-text desktop-only-inline">All Lectures</span>
            <kbd className="hero-kbd-hint desktop-only-inline">Ctrl+K</kbd>
            <span className="cmd-badge-text mobile-only-inline">Lectures</span>
          </button>
        </div>
      </div>

      {/* PRIMARY ACTION: RESUME STREAM (hidden when Continue Learning shelf is already visible) */}
      {syncedResume && !isShelfVisible && (
        <div className="resume-stream-action-box">
          <button className="btn-resume-stream" onClick={handleResume}>
            <span className="resume-live-eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="resume-label">RESUME:</span>
            <span className="resume-title-truncate">{syncedResume.lessonTitle || syncedResume.courseTitle}</span>
            <span className="resume-arrow-icon">
              <Icon name="chevron-right" size={14} />
            </span>
          </button>
        </div>
      )}
    </section>
  );
};
