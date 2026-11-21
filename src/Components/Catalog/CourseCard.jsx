import React, { useState } from 'react';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

function getLanguageIconName(icon, name = '') {
  const lower = (name || '').toLowerCase();
  if (lower.includes('java') && !lower.includes('script')) return 'coffee';
  if (lower.includes('c++') || lower.includes('cpp')) return 'terminal';
  if (lower.includes('script') || lower.includes('web') || lower.includes('mern') || lower.includes('delta')) return 'globe';
  if (lower.includes('python') || lower.includes('ai') || lower.includes('ml')) return 'brain';
  if (lower.includes('project')) return 'folder-code';
  if (lower.includes('aptitude')) return 'target';
  return 'code';
}

function isValidPosterUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed === '' || trimmed.includes('course-default-img.png') || trimmed.startsWith('AI/ML Batch')) {
    return false;
  }
  return true;
}

export const CourseCard = React.memo(({ course, onOpen, progressPercent = 0 }) => {
  const [imgError, setImgError] = useState(false);

  const handleCardClick = () => {
    playUiClick();
    if (onOpen) onOpen(course.id);
  };

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
  };

  const hasValidPoster = isValidPosterUrl(course.poster) && !imgError;
  const cleanTitle = (course.title || 'Masterclass').replace(/^\d+\.\s*/, '');
  const iconName = getLanguageIconName(course.language_icon, course.language_name);
  const track = course.language_name || 'Engineering Track';

  return (
    <div
      className="course-hologram-card youtube-style-card"
      onClick={handleCardClick}
      onMouseMove={handleMouseMove}
    >
      <div className="card-border-glow" />

      {/* CARD POSTER / THUMBNAIL WRAPPER */}
      <div className="card-poster-wrapper">
        {hasValidPoster ? (
          <img
            src={course.poster}
            alt=""
            loading="lazy"
            decoding="async"
            className="card-poster-image"
            onError={() => setImgError(true)}
          />
        ) : (
          /* PURE CSS/HTML BULLETPROOF FALLBACK POSTER */
          <div className="card-poster-fallback-stage">
            <div className="fallback-grid-mesh" />
            <div className="fallback-ambient-spotlight" />
            <div className="fallback-content-box">
              <div className="fallback-top-badge">
                <span className="fallback-icon-circle">
                  <Icon name={iconName} size={15} />
                </span>
                <span className="fallback-curriculum-label">CURRICULUM</span>
              </div>
              <h4 className="fallback-title-text" title={cleanTitle}>{cleanTitle}</h4>
              <div className="fallback-track-text">{track}</div>
              <div className="fallback-meta-subtext">Video Lectures &bull; Source Code</div>
            </div>
          </div>
        )}

        {/* TOP-LEFT CATEGORY / TRACK BADGE */}
        <div className="card-top-tags">
          <span className="pill-tag lang-pill">
            <Icon name={iconName} size={12} className="tag-vector-icon" />
            <span className="tag-text">{track}</span>
          </span>
        </div>

        {/* YOUTUBE-STYLE DURATION / LESSONS BADGE (BOTTOM-RIGHT) */}
        <div className="card-duration-badge">
          <Icon name="play" size={10} className="duration-play-icon" />
          <span>{course.total_lessons} Lessons</span>
        </div>

        {/* PROGRESS BAR OVERLAY IF STARTED */}
        {progressPercent > 0 && (
          <div className="card-progress-bar-track">
            <div className="card-progress-bar-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        )}
      </div>

      {/* YOUTUBE-STYLE METADATA ROW BELOW THUMBNAIL */}
      <div className="card-content-body yt-meta-container">
        {/* CHANNEL / TRACK CIRCULAR AVATAR */}
        <div className="yt-channel-avatar" title={track}>
          <Icon name={iconName} size={16} />
        </div>

        {/* TITLE & META DETAILS */}
        <div className="yt-details-column">
          <h3 className="card-course-title yt-course-title" title={course.title}>
            {course.title}
          </h3>

          <div className="yt-meta-row">
            <span className="yt-meta-track">{course.language_tag || track}</span>
            <span className="yt-meta-sep">&bull;</span>
            <span className="yt-meta-modules">{course.total_sections} Modules</span>
            {progressPercent > 0 && (
              <>
                <span className="yt-meta-sep">&bull;</span>
                <span className="yt-meta-progress">{progressPercent}% done</span>
              </>
            )}
          </div>
        </div>

        {/* SLEEK LAUNCH ARROW */}
        <div className="yt-launch-indicator" title="Open course">
          <Icon name="chevron-right" size={15} />
        </div>
      </div>
    </div>
  );
});
