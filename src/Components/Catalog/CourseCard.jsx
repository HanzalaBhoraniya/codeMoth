import React, { useState } from 'react';
import { Icon } from '../Common/Icons';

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

export const CourseCard = React.memo(({ course, onOpen, progressPercent = 0, isKeyboardFocused = false, onFocusCard }) => {
  const [imgError, setImgError] = useState(false);

  const handleCardClick = () => {
    if (onOpen) onOpen(course.id);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCardClick();
    }
  };

  const hasValidPoster = isValidPosterUrl(course.poster) && !imgError;
  const cleanTitle = (course.title || 'Masterclass').replace(/^\d+\.\s*/, '');
  const iconName = getLanguageIconName(course.language_icon, course.language_name);
  const track = course.language_name || 'Engineering Track';

  return (
    <div
      className={`course-hologram-card youtube-style-card clean-card ${isKeyboardFocused ? 'is-kbd-focused' : ''}`}
      role="button"
      tabIndex={0}
      data-kbd-card="true"
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      onFocus={onFocusCard}
    >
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
          /* PURE CSS/HTML FALLBACK POSTER */
          <div className="card-poster-fallback-stage">
            <div className="fallback-content-box">
              <div className="fallback-top-badge">
                <span className="fallback-icon-circle">
                  <Icon name={iconName} size={15} />
                </span>
                <span className="fallback-curriculum-label">CURRICULUM</span>
              </div>
              <h4 className="fallback-title-text" title={cleanTitle}>{cleanTitle}</h4>
              <div className="fallback-track-text">{track}</div>
            </div>
          </div>
        )}

        {/* LESSONS COUNT BADGE (BOTTOM-RIGHT) */}
        <div className="card-duration-badge">
          <Icon name="play" size={10} className="duration-play-icon" />
          <span>{course.total_lessons} {course.total_lessons === 1 ? 'Lesson' : 'Lessons'}</span>
        </div>

        {/* PROGRESS BAR OVERLAY IF STARTED */}
        {progressPercent > 0 && (
          <div className="card-progress-bar-track">
            <div className="card-progress-bar-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        )}
      </div>

      {/* CLEAN METADATA ROW BELOW THUMBNAIL */}
      <div className="card-content-body clean-card-body">
        <h3 className="card-course-title yt-course-title" title={course.title}>
          {course.title}
        </h3>

        <div className="yt-meta-row">
          <span className="yt-meta-track">{course.language_tag || track}</span>
          <span className="yt-meta-sep">&bull;</span>
          <span className="yt-meta-modules">{course.total_sections} {course.total_sections === 1 ? 'Module' : 'Modules'}</span>
          {progressPercent > 0 && (
            <>
              <span className="yt-meta-sep">&bull;</span>
              <span className={`yt-meta-progress ${progressPercent >= 100 ? 'is-complete' : ''}`}>
                {progressPercent >= 100 ? 'Done' : `Resume · ${progressPercent}%`}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
