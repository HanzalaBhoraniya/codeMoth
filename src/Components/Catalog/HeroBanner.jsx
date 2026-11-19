import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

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
  const {
    resumeData,
    openCourse,
    setIsCmdOpen,
    catalogSearch,
    setCatalogSearch,
    setIsSupportModalOpen
  } = useCourse();

  const [index, setIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(true);

  // Main interval: slides up to next track every 2.8s, strictly looping 0 -> 1 -> 2 -> 3 -> 4
  useEffect(() => {
    const timer = setInterval(() => {
      setIsTransitioning(true);
      setIndex((prev) => (prev >= TRACKS.length ? 1 : prev + 1));
    }, 2800);

    return () => clearInterval(timer);
  }, []);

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

  const handleResume = () => {
    if (!resumeData) return;
    playUiClick();
    openCourse(resumeData.courseId, typeof resumeData.flatIndex === 'number' ? resumeData.flatIndex : null);
    navigate(`/course/${resumeData.courseId}`);
  };

  const translateY = `${index * 1.3}em`;

  return (
    <section className="hero-minimalist">
      <div className="hero-ambient-glow" />

      {/* SLEEK CREATOR ATTRIBUTION BAR */}
      <div className="hero-attribution-container">
        <div className="hero-attribution-bar">
          <span className="attribution-status-dot" />
          <span className="attribution-label">Crafted by</span>
          <a
            href="https://t.me/latens0x"
            target="_blank"
            rel="noopener noreferrer"
            className="attribution-link author-handle"
          >
            @latens0x
          </a>
        </div>
      </div>

      {/* HERO HEADLINE WITH CONTINUOUS VERTICAL SLIDING TRACK */}
      <div className="hero-headline-group">
        <h1 className="hero-slide-headline">
          <span className="hero-headline-static">Master</span>
          <span className="hero-scroll-slot">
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
                  {track}
                </span>
              ))}
            </span>
          </span>
        </h1>
      </div>

      {/* HERO ACTION BUTTONS (PRIMARY + SECONDARY) */}
      <div className="hero-actions-container">
        <a
          href="https://t.me/timepass37"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-hero-primary-cta"
        >
          <Icon name="telegram" size={17} />
          <span className="hero-cta-label-full">Join Telegram</span>
          <span className="hero-cta-label-short">Telegram</span>
        </a>

        <button
          type="button"
          className="btn-hero-secondary-cta"
          onClick={() => {
            playUiClick();
            setIsSupportModalOpen(true);
          }}
        >
          <Icon name="donate" size={16} />
          <span className="hero-cta-label-full">Support Project</span>
          <span className="hero-cta-label-short">Support</span>
        </button>
      </div>

      {/* AUTHENTIC SLEEK SEARCH BAR IN DEAD CENTER */}
      <div className="hero-search-wrapper">
        <div className="hero-search-box">
          <div className="hero-search-icon-wrap">
            <Icon name="search" size={17} className="hero-search-icon" />
          </div>
          <input
            type="text"
            className="hero-search-input"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            placeholder="Search courses..."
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
            onClick={() => setIsCmdOpen(true)}
            title="Open Deep Search"
          >
            <span className="cmd-badge-text desktop-only-inline">Search All</span>
            <span className="cmd-badge-text mobile-only-inline">Search</span>
          </button>
        </div>
      </div>

      {/* RESUME STREAM ACTION BOX */}
      {resumeData && (
        <div className="resume-stream-action-box">
          <button className="btn-resume-stream" onClick={handleResume}>
            <span className="pulse-indicator-dot" />
            <span className="resume-label">RESUME:</span>
            <span className="resume-title-truncate">{resumeData.lessonTitle || resumeData.courseTitle}</span>
            <span className="resume-arrow-icon">
              <Icon name="chevron-right" size={14} />
            </span>
          </button>
        </div>
      )}
    </section>
  );
};
