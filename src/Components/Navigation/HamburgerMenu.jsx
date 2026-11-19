import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

const CATEGORIES = [
  { key: 'all', name: 'All Courses', icon: 'layers' },
  { key: 'projects', name: 'Projects', icon: 'folder-code' },
  { key: 'java', name: 'Java (DSA)', icon: 'coffee' },
  { key: 'cpp', name: 'C++ (DSA & STL)', icon: 'terminal' },
  { key: 'javascript', name: 'JavaScript (MERN)', icon: 'globe' },
  { key: 'python', name: 'Python (AI/ML)', icon: 'brain' },
  { key: 'aptitude', name: 'Aptitude & Logic', icon: 'target' }
];

export const HamburgerMenu = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const {
    coursesMeta,
    selectedCategory,
    setSelectedCategory,
    setCatalogSearch,
    bookmarks,
    closeCourse,
    currentCourse,
    theme,
    splitView,
    setSplitView,
    toggleCurriculum,
    isCurriculumManualOpen,
    curriculumPreference
  } = useCourse();

  // Dynamic counts for each category
  const categoryCounts = useMemo(() => {
    const counts = { all: coursesMeta?.length || 0 };
    (coursesMeta || []).forEach(c => {
      const k = c.language_key;
      if (k) {
        counts[k] = (counts[k] || 0) + 1;
      }
    });
    return counts;
  }, [coursesMeta]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Lock body scroll and prevent background interaction when drawer is open
  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      const prevTouchAction = document.body.style.touchAction;
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
      return () => {
        document.body.style.overflow = prevOverflow;
        document.body.style.touchAction = prevTouchAction;
      };
    }
  }, [isOpen]);

  const toggleMenu = () => {
    playUiClick();
    setIsOpen(prev => !prev);
  };

  const handleSelectCategory = (catKey) => {
    playUiClick();
    setSelectedCategory(catKey);
    if (currentCourse) {
      closeCourse();
    }
    setIsOpen(false);
    if (catKey === 'saved') {
      navigate('/saved');
    } else if (catKey === 'all') {
      navigate('/');
    } else {
      navigate(`/category/${catKey}`);
    }
  };

  const handleHomeClick = () => {
    playUiClick();
    setSelectedCategory('all');
    setCatalogSearch('');
    if (currentCourse) {
      closeCourse();
    }
    setIsOpen(false);
    navigate('/');
  };

  const handleNavBack = () => {
    playUiClick();
    if (isSubPage) {
      // Subpages (Settings, Shortcuts, Saved): Return to previous page with course state preserved
      if (window.history.state && window.history.state.idx > 0) {
        navigate(-1);
      } else if (currentCourse?.id) {
        navigate(`/course/${currentCourse.id}`);
      } else {
        navigate('/');
      }
      return;
    }
    // Course Page: Return to Catalog Home
    if (currentCourse) {
      closeCourse();
    }
    navigate('/');
  };

  const THEME_NAMES = {
    'obsidian': 'Obsidian Void',
    'cyber-amber': 'Cyber Amber',
    'matrix-emerald': 'Terminal Matrix',
    'synthwave': 'Synthwave Neon'
  };

  const isCoursePage = location.pathname.startsWith('/course/') && !!currentCourse;
  const isSettingsPage = location.pathname === '/settings';
  const isShortcutsPage = location.pathname === '/shortcuts';
  const isSavedPage = location.pathname === '/saved';
  const isSubPage = isSettingsPage || isShortcutsPage || isSavedPage;

  // Curriculum visibility calculation for header module toggle
  const isCodePlayground = splitView === 'split-code';
  const isCurriculumVisible = useMemo(() => {
    if (isCodePlayground) return false;
    if (typeof window !== 'undefined' && window.innerWidth <= 768) return true;
    if (isCurriculumManualOpen !== null) return isCurriculumManualOpen;
    if (curriculumPreference === 'hidden') return false;
    return true;
  }, [isCodePlayground, isCurriculumManualOpen, curriculumPreference]);

  return (
    <>
      {/* ====================================================================
          UNIFIED TOP NAVBAR PINNED AT TOP LEFT
          Hamburger is an integrated nav element, NOT an arbitrary floating circle
          ==================================================================== */}
      <header className="app-top-navbar">
        {/* LEFT NAV CLUSTER: Back Button on Course/Subpages, Hamburger on Home */}
        <div className="nav-cluster-left">
          {isCoursePage || isSubPage ? (
            /* SUBPAGES / COURSE PAGE: Clean Back Button on Both Mobile & Desktop */
            <button
              type="button"
              className="btn-nav-back-clean"
              onClick={handleNavBack}
              title="Return to previous view"
              aria-label="Back"
            >
              <Icon name="arrow-left" size={18} />
              <span className="desktop-only-inline">Back</span>
            </button>
          ) : (
            /* CATALOG / HOME PAGE: Clean Circular Hamburger Menu Button */
            <button
              className={`nav-hamburger-btn ${isOpen ? 'active' : ''}`}
              onClick={toggleMenu}
              aria-label={isOpen ? 'Close menu' : 'Open category menu'}
              title={isOpen ? 'Close Menu (Esc)' : 'Open Categories Menu'}
              type="button"
            >
              <span className="hamburger-icon-wrap">
                <Icon name={isOpen ? 'close' : 'menu'} size={19} />
              </span>
            </button>
          )}

          {isCoursePage ? (
            /* COURSE TITLE & INFO: Positioned between Back and Settings */
            <div className="nav-course-title-wrap">
              <span className="nav-course-name" title={currentCourse.title}>
                {currentCourse.title}
              </span>
              <span className="nav-course-stats desktop-only-inline">
                &bull; {currentCourse.total_sections} Modules &bull; {currentCourse.total_lessons} Lectures
              </span>
            </div>
          ) : isSubPage ? (
            /* SUB-PAGE TITLE */
            <div className="nav-course-title-wrap">
              <span className="nav-course-name">
                {isSettingsPage ? 'Settings' : isShortcutsPage ? 'Keyboard Shortcuts' : 'Saved Lectures'}
              </span>
            </div>
          ) : (
            /* BRAND HOME LOGO & TITLE (Desktop Only) */
            <div
              className="nav-brand-title-wrap desktop-only-flex"
              onClick={handleHomeClick}
              title="Unlocked World Home"
              role="button"
              tabIndex={0}
            >
              <div className="coding-logo-symbol">&lt;/&gt;</div>
              <span className="nav-brand-text">UNLOCKED WORLD</span>
            </div>
          )}
        </div>

        {/* RIGHT NAV CLUSTER */}
        <div className="nav-cluster-right">
          {isCoursePage && (
            <>
              {/* Workspace Mode Tabs (Cinema Stage / Code Playground) - Desktop Only */}
              <div className="workspace-mode-dock-bar desktop-only-flex">
                <button
                  type="button"
                  className={`nav-mode-pill ${splitView === 'video-only' ? 'active' : ''}`}
                  onClick={() => { playUiClick(); setSplitView('video-only'); }}
                >
                  <Icon name="play" size={13} />
                  <span>Cinema Stage</span>
                </button>
                <button
                  type="button"
                  className={`nav-mode-pill ${splitView === 'split-code' ? 'active' : ''}`}
                  onClick={() => { playUiClick(); setSplitView('split-code'); }}
                >
                  <Icon name="code" size={13} />
                  <span>Code Playground</span>
                </button>
              </div>

              {/* Modules Toggle Button - Desktop Only */}
              {!isCodePlayground && (
                <button
                  type="button"
                  className={`btn-top-curriculum desktop-only-flex ${isCurriculumVisible ? 'active' : ''}`}
                  onClick={() => toggleCurriculum()}
                  title={isCurriculumVisible ? 'Hide curriculum to maximize video' : 'Show curriculum sidebar'}
                >
                  <Icon name="layers" size={14} />
                  <span className="btn-curriculum-label">{isCurriculumVisible ? 'Hide' : 'Modules'}</span>
                </button>
              )}
            </>
          )}

          {/* Quick Saved Link - Desktop Only */}
          {!isSubPage && (
            <button
              type="button"
              className={`nav-action-pill desktop-only-flex ${isSavedPage ? 'active' : ''}`}
              onClick={() => {
                playUiClick();
                navigate('/saved');
              }}
              title="View Saved Lectures"
            >
              <Icon name="heart" size={14} />
              <span className="desktop-only-inline">Saved</span>
              {bookmarks.length > 0 && (
                <span className="nav-pill-badge">{bookmarks.length}</span>
              )}
            </button>
          )}

          {/* Right Action: Settings Icon or Clean Spacer for Perfect Center Balancing */}
          {isSettingsPage ? (
            /* When on Settings page: spacer balances left Back button for dead-center title */
            <div className="nav-action-spacer" aria-hidden="true" />
          ) : (
            <button
              type="button"
              className={`nav-action-icon-btn ${isSettingsPage ? 'active' : ''}`}
              onClick={() => {
                playUiClick();
                navigate('/settings');
              }}
              title="Settings & Themes"
              aria-label="Settings"
            >
              <Icon name="settings" size={17} />
            </button>
          )}
        </div>
      </header>

      {/* BACKDROP OVERLAY */}
      <div
        className={`drawer-backdrop-overlay ${isOpen ? 'visible' : ''}`}
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />

      {/* SLIDE-OUT CATEGORY DRAWER */}
      <aside className={`category-drawer-sidebar ${isOpen ? 'open' : ''}`}>
        {/* DRAWER TOP BAR */}
        <div className="drawer-header-bar">
          <button className="drawer-home-nav-btn" onClick={handleHomeClick} title="Return to Home">
            <span className="drawer-home-logo">&lt;/&gt;</span>
            <div className="drawer-home-text">
              <span className="drawer-home-title">Home</span>
              <span className="drawer-home-sub">All Courses</span>
            </div>
          </button>

          <button
            className="drawer-close-btn"
            onClick={() => setIsOpen(false)}
            aria-label="Close drawer"
            title="Close Menu (Esc)"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {/* CATEGORIES LIST */}
        <div className="drawer-scroll-body">
          <div className="drawer-section-label">
            <span>FILTER BY CATEGORY</span>
          </div>

          <nav className="drawer-nav-list">
            {CATEGORIES.map(cat => {
              const isActive = selectedCategory === cat.key && !isSubPage;
              const count = categoryCounts[cat.key] || 0;

              return (
                <button
                  key={cat.key}
                  className={`drawer-nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelectCategory(cat.key)}
                >
                  <div className="drawer-item-icon">
                    <Icon name={cat.icon} size={16} />
                  </div>
                  <span className="drawer-item-title">{cat.name}</span>
                  {count > 0 && <span className="drawer-item-badge">{count}</span>}
                </button>
              );
            })}
          </nav>

          {/* PERSONAL LIBRARY / BOOKMARKS */}
          <div className="drawer-section-label" style={{ marginTop: '24px' }}>
            <span>PERSONAL LIBRARY</span>
          </div>
          <nav className="drawer-nav-list">
            <button
              className={`drawer-nav-item ${isSavedPage ? 'active' : ''}`}
              onClick={() => handleSelectCategory('saved')}
            >
              <div className="drawer-item-icon">
                <Icon name="heart" size={16} />
              </div>
              <span className="drawer-item-title">Saved Lectures</span>
              <span className="drawer-item-badge">{bookmarks.length}</span>
            </button>
          </nav>

          {/* PREFERENCES & SYSTEM */}
          <div className="drawer-section-label" style={{ marginTop: '24px' }}>
            <span>PREFERENCES</span>
          </div>
          <nav className="drawer-nav-list">
            <button
              className={`drawer-nav-item ${isShortcutsPage ? 'active' : ''}`}
              onClick={() => {
                playUiClick();
                setIsOpen(false);
                navigate('/shortcuts');
              }}
            >
              <div className="drawer-item-icon">
                <Icon name="keyboard" size={16} />
              </div>
              <span className="drawer-item-title">Keyboard Shortcuts</span>
            </button>

            <button
              className={`drawer-nav-item ${isSettingsPage ? 'active' : ''}`}
              onClick={() => {
                playUiClick();
                setIsOpen(false);
                navigate('/settings');
              }}
            >
              <div className="drawer-item-icon">
                <Icon name="settings" size={16} />
              </div>
              <span className="drawer-item-title">Settings</span>
            </button>
          </nav>
        </div>

        {/* DRAWER FOOTER: LIVE THEME & LINK TO SETTINGS */}
        <div className="drawer-footer-box">
          <button
            type="button"
            className="drawer-theme-pill"
            onClick={() => {
              playUiClick();
              setIsOpen(false);
              navigate('/settings');
            }}
            title="Open Settings to customize theme"
          >
            <span className="theme-indicator-dot" />
            <span className="theme-indicator-text">{THEME_NAMES[theme] || theme}</span>
            <Icon name="chevron-right" size={13} className="drawer-theme-arrow" />
          </button>
          <div className="drawer-stats-text">
            <span>Preferences</span>
          </div>
        </div>
      </aside>
    </>
  );
};
