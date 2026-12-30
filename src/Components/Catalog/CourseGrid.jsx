import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { CourseCard } from './CourseCard';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

const SORT_MODES = [
  { key: 'default', label: 'Default' },
  { key: 'in-progress', label: 'In Progress Only' },
  { key: 'most-lessons', label: 'Most Lessons' },
  { key: 'fewest-lessons', label: 'Fewest Lessons' },
  { key: 'az', label: 'Title: A–Z' }
];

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
    openCourse,
    continueLearningList,
    openCommandPalette,
    resumeData,
    showToast
  } = useCourse();

  const [sortMode, setSortMode] = useState('default'); // 'default' | 'in-progress' | 'most-lessons' | 'fewest-lessons' | 'az'
  const [focusedCardIdx, setFocusedCardIdx] = useState(-1);
  const gridContainerRef = useRef(null);

  // Live counts per category for inline tab badges
  const categoryCounts = useMemo(() => {
    const counts = { all: coursesMeta?.length || 0 };
    (coursesMeta || []).forEach(c => {
      if (c.language_key) {
        counts[c.language_key] = (counts[c.language_key] || 0) + 1;
      }
    });
    return counts;
  }, [coursesMeta]);

  const handleCategoryTabClick = useCallback((key) => {
    playUiClick();
    setSelectedCategory(key);
    setFocusedCardIdx(-1);
    if (key === 'all') navigate('/');
    else navigate(`/category/${key}`);
  }, [navigate, setSelectedCategory]);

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
    if (selectedCategory !== 'all') {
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

    // Sort / In-Progress filter
    if (sortMode === 'in-progress') {
      list = list.filter(c => (progressData[c.id]?.completedLessons?.length || 0) > 0);
      list.sort((a, b) => {
        const pA = a.total_lessons > 0 ? (progressData[a.id]?.completedLessons?.length || 0) / a.total_lessons : 0;
        const pB = b.total_lessons > 0 ? (progressData[b.id]?.completedLessons?.length || 0) / b.total_lessons : 0;
        return pB - pA;
      });
    } else if (sortMode === 'most-lessons') {
      list.sort((a, b) => (b.total_lessons || 0) - (a.total_lessons || 0));
    } else if (sortMode === 'fewest-lessons') {
      list.sort((a, b) => (a.total_lessons || 0) - (b.total_lessons || 0));
    } else if (sortMode === 'az') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }

    return list;
  }, [coursesMeta, selectedCategory, catalogSearch, sortMode, progressData]);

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
  const activeListLength = displayedCourses.length;

  // Reset card focus when switching category, sort, or search
  useEffect(() => {
    setFocusedCardIdx(-1);
  }, [selectedCategory, sortMode, catalogSearch]);

  // Helper to measure actual rendered grid column count for accurate ArrowUp/ArrowDown jumps
  const getGridColumnCount = useCallback(() => {
    const gridEl = gridContainerRef.current;
    if (!gridEl) return 1;
    const cols = window.getComputedStyle(gridEl).gridTemplateColumns;
    if (!cols || cols === 'none') return 1;
    return cols.trim().split(/\s+/).length || 1;
  }, []);

  // Scroll focused card into view & keep DOM focus aligned
  useEffect(() => {
    if (focusedCardIdx < 0 || !gridContainerRef.current) return;
    const cards = gridContainerRef.current.querySelectorAll('[data-kbd-card="true"]');
    const target = cards[focusedCardIdx];
    if (target) {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (document.activeElement !== target) {
        target.focus({ preventScroll: true });
      }
    }
  }, [focusedCardIdx, activeListLength]);

  // Listen for ArrowDown/Enter handoff from Hero search bar
  useEffect(() => {
    const handleFocusFirstCard = () => {
      if (activeListLength > 0) {
        setFocusedCardIdx(0);
      }
    };
    window.addEventListener('codemoth:focus-first-card', handleFocusFirstCard);
    return () => window.removeEventListener('codemoth:focus-first-card', handleFocusFirstCard);
  }, [activeListLength]);

  // Full catalog keyboard controller (1-8 tabs, s sort, r resume, d drawer, vim/arrow grid nav)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (document.documentElement.dataset.kbdChord) return;
      if (document.querySelector('.cmd-backdrop') || document.querySelector('.category-drawer-sidebar.open') || document.querySelector('.modal-backdrop-cyber')) {
        return;
      }

      const key = e.key;
      const lower = key.toLowerCase();

      // 1-7: instant category tab switch
      if (key >= '1' && key <= '7') {
        const idx = parseInt(key, 10) - 1;
        if (idx < CATEGORIES.length) {
          e.preventDefault();
          handleCategoryTabClick(CATEGORIES[idx].key);
        }
        return;
      }

      // s: cycle sort mode on course catalog
      if (lower === 's') {
        e.preventDefault();
        setSortMode(prev => {
          const currIdx = SORT_MODES.findIndex(m => m.key === prev);
          const next = SORT_MODES[(currIdx + 1) % SORT_MODES.length];
          showToast(`Sort: ${next.label}`);
          return next.key;
        });
        return;
      }

      // r: resume last watched lecture (synced with Continue Learning shelf)
      if (lower === 'r') {
        const target = (continueLearningList && continueLearningList.length > 0) ? continueLearningList[0] : resumeData;
        if (target) {
          e.preventDefault();
          handleOpenCourse(target.courseId, typeof target.flatIndex === 'number' ? target.flatIndex : null);
        }
        return;
      }

      // d: toggle navigation drawer
      if (lower === 'd') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('codemoth:toggle-drawer'));
        return;
      }

      // Escape: clear card keyboard highlight
      if (key === 'Escape' && focusedCardIdx !== -1) {
        e.preventDefault();
        setFocusedCardIdx(-1);
        document.activeElement?.blur?.();
        return;
      }

      // Ignore grid movement if empty
      if (activeListLength === 0) return;

      const cols = getGridColumnCount();

      // Down / j
      if (key === 'ArrowDown' || lower === 'j') {
        e.preventDefault();
        setFocusedCardIdx(prev => {
          if (prev < 0) return 0;
          const next = prev + cols;
          return next < activeListLength ? next : activeListLength - 1;
        });
        return;
      }

      // Up / k
      if (key === 'ArrowUp' || lower === 'k') {
        e.preventDefault();
        setFocusedCardIdx(prev => {
          if (prev < 0) return 0;
          if (prev < cols) {
            // Row 0 -> jump smoothly back to hero search input
            window.dispatchEvent(new CustomEvent('codemoth:focus-catalog-search'));
            return -1;
          }
          return prev - cols;
        });
        return;
      }

      // Right / l
      if (key === 'ArrowRight' || lower === 'l') {
        e.preventDefault();
        setFocusedCardIdx(prev => (prev < 0 ? 0 : Math.min(prev + 1, activeListLength - 1)));
        return;
      }

      // Left / h
      if (key === 'ArrowLeft' || lower === 'h') {
        e.preventDefault();
        setFocusedCardIdx(prev => (prev < 0 ? 0 : Math.max(prev - 1, 0)));
        return;
      }

      // Enter / Space: open focused card (when not already focused on an interactive element that handles its own click)
      if ((key === 'Enter' || key === ' ') && focusedCardIdx >= 0 && !['BUTTON', 'A'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        const course = displayedCourses[focusedCardIdx];
        if (course) handleOpenCourse(course.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleCategoryTabClick,
    continueLearningList,
    resumeData,
    showToast,
    focusedCardIdx,
    activeListLength,
    displayedCourses,
    getGridColumnCount
  ]);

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
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenCourse(item.courseId, item.flatIndex)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenCourse(item.courseId, item.flatIndex);
                    }
                  }}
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

      {/* INLINE CATEGORY FILTER TABS */}
      <div className="catalog-category-tabs" role="tablist" aria-label="Course categories">
        {CATEGORIES.map(cat => {
          const isActive = selectedCategory === cat.key;
          const count = categoryCounts[cat.key] || 0;
          return (
            <button
              key={cat.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`category-tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => handleCategoryTabClick(cat.key)}
            >
              <Icon name={cat.icon} size={13} />
              <span>{cat.name}</span>
              {count > 0 && <span className="category-tab-count">{count}</span>}
            </button>
          );
        })}
      </div>

      {/* STATUS / CATEGORY HEADER */}
      <div className="catalog-status-header">
        <div className="status-header-left">
          <h2 className="catalog-active-category-title">
            {activeCategoryObj?.name || 'All Courses'}
          </h2>
          <span className="status-count-badge">
            {filteredCourses.length} Courses
          </span>
        </div>

        <div className="status-header-right">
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

          <select
            className="catalog-sort-select"
            value={sortMode}
            onChange={(e) => {
              playUiClick();
              setSortMode(e.target.value);
            }}
            aria-label="Sort or filter courses"
          >
            <option value="default">Sort: Default</option>
            <option value="in-progress">In Progress Only</option>
            <option value="most-lessons">Most Lessons</option>
            <option value="fewest-lessons">Fewest Lessons</option>
            <option value="az">Title: A–Z</option>
          </select>
        </div>
      </div>

      {/* COURSE GRID CARDS */}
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
              <h3>
                {sortMode === 'in-progress'
                  ? 'No started courses here yet'
                  : 'No courses match your filter'}
              </h3>
              <p>
                {sortMode === 'in-progress'
                  ? 'Open any course and mark a lesson complete to track it here.'
                  : `No course titles matched \u201C${catalogSearch}\u201D in this category.`}
              </p>
              <div className="empty-search-actions">
                {catalogSearch.trim() && (
                  <button
                    type="button"
                    className="btn-search-lectures-handoff"
                    onClick={() => {
                      playUiClick();
                      openCommandPalette(catalogSearch.trim());
                    }}
                  >
                    <Icon name="search" size={14} />
                    <span>Search inside all lectures for &ldquo;{catalogSearch.trim()}&rdquo;</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn-reset-search"
                  onClick={() => {
                    playUiClick();
                    setSortMode('default');
                    setCatalogSearch('');
                    setSelectedCategory('all');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            </div>
          ) : (
            <>
              <div
                ref={gridContainerRef}
                key={`${selectedCategory}-${sortMode}`}
                className="courses-grid-container catalog-grid-fade-in"
              >
                {displayedCourses.map((course, idx) => {
                  const completedCount = progressData[course.id]?.completedLessons?.length || 0;
                  const progressPercent = course.total_lessons > 0 ? Math.round((completedCount / course.total_lessons) * 100) : 0;

                  return (
                    <CourseCard
                      key={course.id}
                      course={course}
                      onOpen={handleOpenCourse}
                      progressPercent={progressPercent}
                      isKeyboardFocused={focusedCardIdx === idx}
                      onFocusCard={() => setFocusedCardIdx(idx)}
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
    </section>
  );
};
