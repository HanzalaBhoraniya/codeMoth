import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { CourseCard } from './CourseCard';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

function formatTimeRemaining(duration, current) {
  const rem = Math.max(0, (duration || 0) - (current || 0));
  const m = Math.floor(rem / 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return `${h}h ${rm}m left`;
  }
  if (m > 0) return `${m}m left`;
  return `${rem}s left`;
}

const BATCHES_PER_PAGE = 16;

const CATEGORIES = [
  { key: 'all', name: 'All Courses', icon: 'layers' },
  { key: 'projects', name: 'Projects', icon: 'folder-code' },
  { key: 'java', name: 'Java (DSA)', icon: 'coffee' },
  { key: 'cpp', name: 'C++ (DSA & STL)', icon: 'terminal' },
  { key: 'javascript', name: 'JavaScript (MERN)', icon: 'globe' },
  { key: 'python', name: 'Python (AI/ML)', icon: 'brain' },
  { key: 'aptitude', name: 'Aptitude & Logic', icon: 'target' }
];

export const CourseGrid = () => {
  const navigate = useNavigate();
  const {
    coursesMeta,
    isLoadingMeta,
    selectedCategory,
    setSelectedCategory,
    catalogSearch,
    setCatalogSearch,
    progressData,
    bookmarks,
    openCourse,
    toggleBookmark,
    continueLearningList
  } = useCourse();

  // Persist loaded batch count across navigating back and forth from course pages
  const [visibleCount, setVisibleCount] = useState(() => {
    try {
      const saved = sessionStorage.getItem(`codemoth_visible_${selectedCategory}`);
      const parsed = saved ? parseInt(saved, 10) : BATCHES_PER_PAGE;
      return parsed && parsed >= BATCHES_PER_PAGE ? parsed : BATCHES_PER_PAGE;
    } catch (_) {
      return BATCHES_PER_PAGE;
    }
  });

  const prevCategoryRef = useRef(selectedCategory);
  const prevSearchRef = useRef(catalogSearch);

  // Reset pagination only when the user deliberately switches category or searches
  useEffect(() => {
    if (prevCategoryRef.current !== selectedCategory || prevSearchRef.current !== catalogSearch) {
      prevCategoryRef.current = selectedCategory;
      prevSearchRef.current = catalogSearch;
      setVisibleCount(BATCHES_PER_PAGE);
      try {
        sessionStorage.setItem(`codemoth_visible_${selectedCategory}`, BATCHES_PER_PAGE.toString());
      } catch (_) {}
    }
  }, [selectedCategory, catalogSearch]);

  const handleOpenCourse = (courseId, startFlatIndex = null) => {
    try {
      sessionStorage.setItem('codemoth_catalog_scroll', window.scrollY.toString());
    } catch (_) {}
    openCourse(courseId, startFlatIndex);
    navigate(`/course/${courseId}`);
  };

  // Restore scroll position when returning from course
  useEffect(() => {
    try {
      const savedScroll = sessionStorage.getItem('codemoth_catalog_scroll');
      if (savedScroll) {
        const pos = parseInt(savedScroll, 10);
        sessionStorage.removeItem('codemoth_catalog_scroll');
        requestAnimationFrame(() => {
          window.scrollTo({ top: pos, behavior: 'instant' });
        });
      }
    } catch (_) {}
  }, []);

  const filteredCourses = useMemo(() => {
    let list = [...(coursesMeta || [])];

    // Category filter
    if (selectedCategory !== 'all' && selectedCategory !== 'saved') {
      list = list.filter(c => c.language_key === selectedCategory);
    }

    // Search query filter
    if (catalogSearch && catalogSearch.trim()) {
      const q = catalogSearch.toLowerCase().trim();
      list = list.filter(c =>
        (c.title && c.title.toLowerCase().includes(q)) ||
        (c.category && c.category.toLowerCase().includes(q)) ||
        (c.instructor && c.instructor.toLowerCase().includes(q)) ||
        (c.description && c.description.toLowerCase().includes(q))
      );
    }

    return list;
  }, [coursesMeta, selectedCategory, catalogSearch]);

  const displayedCourses = useMemo(() => {
    return filteredCourses.slice(0, visibleCount);
  }, [filteredCourses, visibleCount]);

  const handleLoadMore = () => {
    playUiClick();
    setVisibleCount(prev => {
      const next = prev + BATCHES_PER_PAGE;
      try {
        sessionStorage.setItem(`codemoth_visible_${selectedCategory}`, next.toString());
      } catch (_) {}
      return next;
    });
  };

  const activeCategoryObj = CATEGORIES.find(c => c.key === selectedCategory);
  const shelfItems = (continueLearningList || []).slice(0, 5);

  return (
    <section className="catalog-grid-section minimalist">
      {/* NETFLIX-STYLE CONTINUE LEARNING SHELF */}
      {shelfItems.length > 0 && !catalogSearch && selectedCategory === 'all' && (
        <div className="continue-learning-shelf">
          <div className="shelf-header">
            <div className="shelf-title-wrap">
              <Icon name="play" size={14} className="text-amber" />
              <h3 className="shelf-title">CONTINUE LEARNING</h3>
              <span className="shelf-count-badge">{shelfItems.length}</span>
            </div>
            <span className="shelf-subtitle">Jump back in where you left off</span>
          </div>
          <div className="continue-learning-scroll">
            {shelfItems.map(item => {
              const percent = item.duration > 0 ? Math.min(100, Math.round((item.currentTime / item.duration) * 100)) : 0;
              const timeLeft = formatTimeRemaining(item.duration, item.currentTime);

              return (
                <div
                  key={`${item.courseId}_${item.lessonNum}`}
                  className="continue-card"
                  onClick={() => handleOpenCourse(item.courseId, item.flatIndex)}
                  title={`Resume ${item.lessonTitle}`}
                >
                  <div className="continue-card-poster">
                    {item.poster ? (
                      <img
                        src={item.poster}
                        alt=""
                        className="continue-poster-img"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="continue-poster-fallback">
                        <Icon name="play" size={24} />
                      </div>
                    )}
                    <div className="continue-play-overlay">
                      <div className="play-circle-badge">
                        <Icon name="play" size={14} />
                      </div>
                    </div>
                    <div className="continue-time-left">{timeLeft}</div>
                    <div className="continue-progress-track">
                      <div className="continue-progress-bar" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                  <div className="continue-card-info">
                    <span className="continue-course-title">{item.courseTitle || 'Masterclass'}</span>
                    <h4 className="continue-lesson-title" title={item.lessonTitle}>
                      {item.lessonNum ? `${String(item.lessonNum).padStart(2, '0')}. ` : ''}{item.lessonTitle}
                    </h4>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STATUS / CATEGORY HEADER */}
      <div className="catalog-status-header">
        <div className="status-header-left">
          <h2 className="catalog-active-category-title">
            {selectedCategory === 'saved'
              ? 'Saved Lectures & Bookmarks'
              : activeCategoryObj?.name || 'All Courses'}
          </h2>
          <span className="status-count-badge">
            {selectedCategory === 'saved' ? bookmarks.length : filteredCourses.length}{' '}
            {selectedCategory === 'saved' ? 'Saved' : 'Courses'}
          </span>
        </div>

        {catalogSearch && (
          <div className="search-active-pill">
            <span>Query: &ldquo;{catalogSearch}&rdquo;</span>
            <button
              className="btn-clear-search-pill"
              onClick={() => {
                playUiClick();
                setCatalogSearch('');
              }}
              title="Clear search query"
            >
              <Icon name="close" size={12} />
            </button>
          </div>
        )}
      </div>

      {/* BOOKMARKS LIST VIEW */}
      {selectedCategory === 'saved' ? (
        <div className="bookmarks-view-stage">
          {bookmarks.length === 0 ? (
            <div className="bookmarks-empty-box">
              <div className="empty-icon-wrap">
                <Icon name="heart" size={28} />
              </div>
              <h3>No Saved Lectures Yet</h3>
              <p>Bookmark any lecture while watching to quickly access your favorite topics and revisions here.</p>
              <button
                type="button"
                className="btn-browse-courses"
                onClick={() => {
                  playUiClick();
                  setSelectedCategory('all');
                  navigate('/');
                }}
              >
                <Icon name="layers" size={15} />
                <span>Browse All Courses</span>
              </button>
            </div>
          ) : (
            <div className="bookmarks-grid">
              {bookmarks.map((bm, i) => {
                const courseObj = coursesMeta?.find(c => c.id === bm.courseId);
                const lessonTitle = bm.lessonTitle || bm.title || `Lesson #${bm.lessonNum}`;
                const courseTitle = (bm.courseTitle || courseObj?.title || 'Masterclass').replace(/^\d+\.\s*/, '');
                const hasPoster = courseObj?.poster && !courseObj.poster.includes('course-default-img.png');

                return (
                  <div
                    key={`${bm.courseId}-${bm.lessonNum}-${i}`}
                    className="bookmark-card-cyber"
                    onClick={() => handleOpenCourse(bm.courseId, bm.flatIndex || 0)}
                  >
                    <div className="bm-card-media">
                      {hasPoster ? (
                        <img src={courseObj.poster} alt="" className="bm-card-poster" loading="lazy" decoding="async" />
                      ) : (
                        <div className="bm-card-fallback">
                          <Icon name="play" size={28} className="bm-fallback-icon" />
                        </div>
                      )}
                      <div className="bm-card-overlay">
                        <span className="bm-play-pill">
                          <Icon name="play" size={13} />
                          <span>Watch</span>
                        </span>
                      </div>
                      <div className="bm-badge-row">
                        <span className="bm-num-badge">#{bm.lessonNum}</span>
                        {courseObj?.language_name && (
                          <span className="bm-lang-badge">{courseObj.language_name}</span>
                        )}
                      </div>
                    </div>

                    <div className="bm-card-content">
                      <span className="bm-course-name" title={courseTitle}>
                        {courseTitle}
                      </span>
                      <h4 className="bm-lesson-name" title={lessonTitle}>
                        {lessonTitle}
                      </h4>

                      <div className="bm-card-footer">
                        <button
                          type="button"
                          className="btn-bm-play"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenCourse(bm.courseId, bm.flatIndex || 0);
                          }}
                        >
                          <Icon name="play" size={12} />
                          <span>Play Lecture</span>
                        </button>
                        <button
                          type="button"
                          className="btn-bm-remove"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBookmark(bm);
                          }}
                          title="Remove from saved bookmarks"
                        >
                          <Icon name="heart" size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* COURSE GRID CARDS */
        <>
          {isLoadingMeta ? (
            <div className="courses-grid-skeleton">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="skeleton-card-pulse" />
              ))}
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="no-courses-found-box">
              <Icon name="search" size={36} className="text-dim" />
              <h3>No courses match your filter</h3>
              <p>No results found for &ldquo;{catalogSearch}&rdquo; in this category.</p>
              <button
                className="btn-reset-search"
                onClick={() => {
                  playUiClick();
                  setCatalogSearch('');
                  setSelectedCategory('all');
                }}
              >
                Reset Search &amp; Show All Courses
              </button>
            </div>
          ) : (
            <>
              <div className="courses-grid-container">
                {displayedCourses.map(course => {
                  const completedCount = progressData[course.id]?.completedLessons?.length || 0;
                  const progressPercent = course.total_lessons > 0 ? Math.round((completedCount / course.total_lessons) * 100) : 0;

                  return (
                    <CourseCard
                      key={course.id}
                      course={course}
                      onOpen={handleOpenCourse}
                      progressPercent={progressPercent}
                    />
                  );
                })}
              </div>

              {/* LOAD MORE COURSES BUTTON */}
              {visibleCount < filteredCourses.length && (
                <div className="load-more-section">
                  <button
                    className="btn-load-more"
                    onClick={handleLoadMore}
                  >
                    <span>Load More Courses ({displayedCourses.length} of {filteredCourses.length})</span>
                    <Icon name="chevron-down" size={14} />
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
};
