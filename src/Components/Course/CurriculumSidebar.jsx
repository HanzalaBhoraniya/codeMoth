import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

export const CurriculumSidebar = () => {
  const {
    currentCourse,
    flatLessons,
    currentFlatIndex,
    playLesson,
    progressData,
    toggleLessonComplete,
    toggleModuleComplete
  } = useCourse();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'videos' | 'pdfs' | 'unwatched'
  const [showJumpPill, setShowJumpPill] = useState(false);

  const activeSectionIndex = flatLessons[currentFlatIndex]?.sectionIndex ?? 0;
  const [openSections, setOpenSections] = useState({ [activeSectionIndex]: true });
  
  const activeLessonRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const curriculumSearchRef = useRef(null);

  // Allow pressing '/' anywhere on a course page to jump straight to curriculum search
  useEffect(() => {
    const handleFocusCurriculumSearch = () => {
      if (curriculumSearchRef.current) {
        curriculumSearchRef.current.focus();
        curriculumSearchRef.current.select();
      }
    };
    window.addEventListener('codemoth:focus-curriculum-search', handleFocusCurriculumSearch);
    return () => window.removeEventListener('codemoth:focus-curriculum-search', handleFocusCurriculumSearch);
  }, []);

  // When active lesson changes, ensure its section is open and auto-center it
  useEffect(() => {
    if (activeSectionIndex !== undefined) {
      setOpenSections(prev => ({
        ...prev,
        [activeSectionIndex]: true
      }));
    }
  }, [activeSectionIndex]);

  // Safely auto-center active lesson strictly inside sidebar scroll container WITHOUT scrolling the browser window
  const scrollToActiveLesson = useCallback((smooth = true) => {
    // On mobile, the curriculum flows naturally with the main page - do not force-scroll container
    if (typeof window !== 'undefined' && window.innerWidth <= 768) return;

    const container = scrollContainerRef.current;
    const activeEl = activeLessonRef.current;
    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const currentScrollTop = container.scrollTop;
    const relativeOffset = activeRect.top - containerRect.top + currentScrollTop;
    const targetScroll = relativeOffset - (containerRect.height / 2) + (activeRect.height / 2);

    container.scrollTo({
      top: Math.max(0, targetScroll),
      behavior: smooth ? 'smooth' : 'auto'
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToActiveLesson(true);
    }, 120);
    return () => clearTimeout(timer);
  }, [currentFlatIndex, activeSectionIndex, scrollToActiveLesson]);

  // Smart IntersectionObserver: reveal "Jump to Current" floating pill ONLY when active lesson is scrolled out of view
  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = activeLessonRef.current;
    if (!container || !activeEl) {
      setShowJumpPill(false);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        setShowJumpPill(!entry.isIntersecting);
      },
      {
        root: container,
        threshold: 0.15
      }
    );

    observer.observe(activeEl);
    return () => observer.disconnect();
  }, [currentFlatIndex, openSections, filterMode, searchQuery]);

  const handleJumpToCurrent = () => {
    playUiClick();
    if (activeSectionIndex !== undefined) {
      setOpenSections(prev => ({ ...prev, [activeSectionIndex]: true }));
    }
    setTimeout(() => {
      scrollToActiveLesson(true);
    }, 60);
  };

  // Toggle accordion section
  const toggleSection = (idx) => {
    playUiClick();
    setOpenSections(prev => ({
      ...prev,
      [idx]: !prev[idx]
    }));
  };

  const sections = useMemo(() => currentCourse?.sections || [], [currentCourse]);

  // Completed lessons set for O(1) lookups
  const completedList = useMemo(() => {
    return (currentCourse && progressData[currentCourse.id]?.completedLessons) || [];
  }, [currentCourse, progressData]);
  const completedSet = useMemo(() => new Set(completedList), [completedList]);

  // Total course completion stats
  const totalLessonsCount = flatLessons.length;
  const totalCompletedCount = flatLessons.filter(l => completedSet.has(l.num)).length;
  const completionPercent = totalLessonsCount > 0 ? Math.round((totalCompletedCount / totalLessonsCount) * 100) : 0;

  const lessonIndexMap = useMemo(() => {
    const map = new Map();
    flatLessons.forEach((fl, idx) => {
      map.set(fl.num, idx);
    });
    return map;
  }, [flatLessons]);

  const currentLessonNum = flatLessons[currentFlatIndex]?.num;
  const hasActiveFilter = Boolean(searchQuery.trim() || filterMode !== 'all');

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sections.map((sec, sIdx) => {
      let visibleLessons = sec.lessons || [];
      if (q) {
        visibleLessons = visibleLessons.filter(l => l.title.toLowerCase().includes(q));
      }
      if (filterMode === 'videos') {
        visibleLessons = visibleLessons.filter(l => l.type !== 'pdf');
      } else if (filterMode === 'pdfs') {
        visibleLessons = visibleLessons.filter(l => l.type === 'pdf');
      } else if (filterMode === 'unwatched') {
        visibleLessons = visibleLessons.filter(l => !completedSet.has(l.num));
      }
      return { sec, sIdx, visibleLessons };
    });
  }, [sections, searchQuery, filterMode, completedSet]);

  const totalVisibleMatches = useMemo(() => {
    return filteredSections.reduce((sum, item) => sum + item.visibleLessons.length, 0);
  }, [filteredSections]);

  const handleClearCurriculumFilters = () => {
    playUiClick();
    setSearchQuery('');
    setFilterMode('all');
  };

  return (
    <aside className="curriculum-sidebar-container">
      {/* SIDEBAR HEADER */}
      <div className="curriculum-header">
        <div className="curriculum-header-row">
          <div className="title-with-badge">
            <h4>COURSE CURRICULUM</h4>
            <span className="count-pill">{sections.length} MODULES</span>
          </div>

          <div className="completion-badge-wrap" title={`${totalCompletedCount} of ${totalLessonsCount} lessons finished`}>
            <span className="percent-text">{completionPercent}%</span>
            <div className="mini-progress-track">
              <div className="mini-progress-fill" style={{ width: `${completionPercent}%` }} />
            </div>
          </div>
        </div>

        {/* SEARCH LESSONS INPUT */}
        <div className="curriculum-search-bar">
          <Icon name="search" size={14} className="search-icon-dim" />
          <input
            ref={curriculumSearchRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                const firstRow = scrollContainerRef.current?.querySelector('[data-kbd-lesson="true"]');
                if (firstRow) firstRow.focus();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                if (searchQuery) setSearchQuery('');
                e.currentTarget.blur();
              }
            }}
            placeholder="Filter lectures... (press /)"
            className="curriculum-search-input"
          />
          {searchQuery && (
            <button className="btn-clear-filter" onClick={() => setSearchQuery('')}>
              <Icon name="x" size={12} />
            </button>
          )}
        </div>

        {/* QUICK FILTER PILLS (All, Videos, PDFs, Unwatched) */}
        <div className="curriculum-filter-pills-row">
          {[
            { key: 'all', label: 'All' },
            { key: 'videos', label: 'Videos' },
            { key: 'pdfs', label: 'PDFs' },
            { key: 'unwatched', label: 'Unwatched' }
          ].map(p => (
            <button
              key={p.key}
              className={`filter-pill-btn ${filterMode === p.key ? 'active' : ''}`}
              onClick={() => {
                playUiClick();
                setFilterMode(p.key);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* ACCORDION MODULES LIST */}
      <div
        ref={scrollContainerRef}
        className="curriculum-accordion-scroll"
      >
        {hasActiveFilter && totalVisibleMatches === 0 ? (
          <div className="curriculum-empty-state">
            <Icon name="search" size={26} className="text-dim" />
            <p className="curriculum-empty-title">No lectures match your search</p>
            <button
              type="button"
              className="btn-curriculum-clear-filter"
              onClick={handleClearCurriculumFilters}
            >
              Clear filter
            </button>
          </div>
        ) : (
        filteredSections.map(({ sec, sIdx, visibleLessons }) => {
          if (visibleLessons.length === 0 && hasActiveFilter) {
            return null;
          }

          const isOpen = hasActiveFilter ? true : Boolean(openSections[sIdx]);
          const secLessons = sec.lessons || [];
          const secCompletedCount = secLessons.filter(l => completedSet.has(l.num)).length;
          const isAllSectionCompleted = secLessons.length > 0 && secCompletedCount === secLessons.length;

          // Mini SVG Progress Ring
          const ringRadius = 7;
          const circumference = 2 * Math.PI * ringRadius;
          const ratio = secLessons.length > 0 ? (secCompletedCount / secLessons.length) : 0;
          const strokeDashoffset = circumference - (ratio * circumference);

          return (
            <div key={sIdx} className={`curriculum-section-block ${isOpen ? 'open' : 'closed'}`}>
              {/* STICKY SECTION HEADER WITH MINI PROGRESS RING */}
              <div
                className="section-block-header sticky-module-header"
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if (e.target.closest('.btn-complete-module')) return;
                  toggleSection(sIdx);
                }}
                onKeyDown={(e) => {
                  if (e.target.closest('button')) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleSection(sIdx);
                  }
                }}
              >
                <div className="section-block-title-row">
                  <Icon name="chevron-down" size={13} className={`chevron-indicator ${isOpen ? 'rotate' : ''}`} />
                  <span className="section-module-num" aria-hidden="true">
                    {String(sIdx + 1).padStart(2, '0')}
                  </span>
                  <span className="section-title-text" title={sec.title}>
                    {sec.title}
                  </span>
                </div>
                <div className="section-actions-cluster">
                  <button
                    type="button"
                    className={`btn-complete-module ${isAllSectionCompleted ? 'all-done' : ''}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleModuleComplete(secLessons.map(l => l.num));
                    }}
                    aria-pressed={isAllSectionCompleted}
                    aria-label={
                      isAllSectionCompleted
                        ? `Mark module ${sIdx + 1} as incomplete`
                        : `Mark module ${sIdx + 1} as completed`
                    }
                    title={isAllSectionCompleted ? 'Mark module as incomplete' : 'Mark full module as completed'}
                  >
                    <Icon name={isAllSectionCompleted ? 'check-circle' : 'check'} size={12} />
                    <span>{isAllSectionCompleted ? 'Done' : 'Mark'}</span>
                  </button>

                  <div className="section-stats-pill" title={`${secCompletedCount} of ${secLessons.length} completed`}>
                    <svg width="18" height="18" viewBox="0 0 18 18" className="module-mini-ring">
                      <circle cx="9" cy="9" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
                      <circle
                        cx="9"
                        cy="9"
                        r={ringRadius}
                        fill="none"
                        stroke="var(--accent-primary)"
                        strokeWidth="2"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        transform="rotate(-90 9 9)"
                      />
                    </svg>
                    <span>{secCompletedCount}/{secLessons.length}</span>
                  </div>
                </div>
              </div>

              {/* LESSONS LIST */}
              {isOpen && (
                <ul className="section-lessons-list">
                  {visibleLessons.map((lesson) => {
                    const fIdx = lessonIndexMap.get(lesson.num) ?? -1;
                    const isActive = fIdx === currentFlatIndex;
                    const isDone = completedSet.has(lesson.num);
                    const isPdf = lesson.type === 'pdf';

                    return (
                      <li
                        key={lesson.num}
                        ref={isActive ? activeLessonRef : null}
                        className={`lesson-row-item ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
                        role="button"
                        tabIndex={0}
                        data-kbd-lesson="true"
                        onClick={() => fIdx !== -1 && playLesson(fIdx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            if (fIdx !== -1) playLesson(fIdx);
                          } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'j') {
                            e.preventDefault();
                            e.stopPropagation();
                            const rows = Array.from(scrollContainerRef.current?.querySelectorAll('[data-kbd-lesson="true"]') || []);
                            const nextRow = rows[rows.indexOf(e.currentTarget) + 1];
                            if (nextRow) nextRow.focus();
                          } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'k') {
                            e.preventDefault();
                            e.stopPropagation();
                            const rows = Array.from(scrollContainerRef.current?.querySelectorAll('[data-kbd-lesson="true"]') || []);
                            const prevIdx = rows.indexOf(e.currentTarget) - 1;
                            if (prevIdx >= 0 && rows[prevIdx]) rows[prevIdx].focus();
                            else curriculumSearchRef.current?.focus();
                          }
                        }}
                      >
                        {/* Checkbox for Completion */}
                        <button
                          className={`btn-check-complete ${isDone ? 'checked' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleLessonComplete(lesson.num);
                          }}
                          title={isDone ? 'Mark as incomplete' : 'Mark as completed'}
                        >
                          <Icon name={isDone ? 'check' : 'circle'} size={12} />
                        </button>

                        {/* Lesson Number */}
                        <span className="lesson-index-tag">
                          {String(lesson.num).padStart(2, '0')}
                        </span>

                        {/* Lesson Title */}
                        <span className="lesson-name-text" title={lesson.title}>
                          {lesson.title}
                        </span>

                        {/* Type Tag (Only show PDF badge if applicable) */}
                        {isPdf && (
                          <span className="pill-type-tag tag-pdf">
                            PDF
                          </span>
                        )}

                        {/* Equalizer animation when playing */}
                        {isActive && (
                          <div className="active-equalizer-bars" title="Now Playing">
                            <span className="eq-bar bar-1"></span>
                            <span className="eq-bar bar-2"></span>
                            <span className="eq-bar bar-3"></span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })
        )}
      </div>

      {/* FLOATING "JUMP TO CURRENT" PILL BUTTON */}
      {showJumpPill && (
        <button
          className="btn-jump-current-pill"
          onClick={handleJumpToCurrent}
          title="Scroll back to currently active lecture"
        >
          <Icon name="arrow-down" size={13} />
          <span>Jump to Current {currentLessonNum ? `(#${currentLessonNum})` : ''}</span>
        </button>
      )}
    </aside>
  );
};
