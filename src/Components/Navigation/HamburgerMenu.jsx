import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useCourse, THEME_CYCLE_INTERVAL } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';

export const HamburgerMenu = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const drawerRef = useRef(null);
  const {
    setSelectedCategory,
    setCatalogSearch,
    closeCourse,
    currentCourse,
    theme,
    themeIndex,
    isAutoTheme,
    toggleCurriculum,
    isCurriculumManualOpen,
    curriculumPreference
  } = useCourse();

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

  // Toggle drawer via global keyboard shortcut ('d' on catalog or Alt+M anywhere)
  useEffect(() => {
    const handleToggleDrawerEvent = () => {
      setIsOpen(prev => !prev);
    };
    window.addEventListener('codemoth:toggle-drawer', handleToggleDrawerEvent);
    return () => window.removeEventListener('codemoth:toggle-drawer', handleToggleDrawerEvent);
  }, []);

  // Auto-focus first item & lock body scroll when drawer opens
  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      const prevTouchAction = document.body.style.touchAction;
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
      const focusTimer = setTimeout(() => {
        const firstBtn = drawerRef.current?.querySelector('.drawer-nav-item');
        if (firstBtn) firstBtn.focus();
      }, 60);
      return () => {
        clearTimeout(focusTimer);
        document.body.style.overflow = prevOverflow;
        document.body.style.touchAction = prevTouchAction;
      };
    }
  }, [isOpen]);

  const handleDrawerKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'j') {
      e.preventDefault();
      const items = Array.from(drawerRef.current?.querySelectorAll('.drawer-nav-item, .drawer-theme-pill') || []);
      const idx = items.indexOf(document.activeElement);
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const items = Array.from(drawerRef.current?.querySelectorAll('.drawer-nav-item, .drawer-theme-pill') || []);
      const idx = items.indexOf(document.activeElement);
      items[(idx - 1 + items.length) % items.length]?.focus();
    }
  };

  const toggleMenu = () => {
    setIsOpen(prev => !prev);
  };

  const handleHomeClick = () => {
    setSelectedCategory('all');
    setCatalogSearch('');
    if (currentCourse) {
      closeCourse();
    }
    setIsOpen(false);
    navigate('/');
  };

  const handleNavBack = () => {
    if (isSubPage) {
      if (window.history.state && window.history.state.idx > 0) {
        navigate(-1);
      } else if (currentCourse?.id) {
        navigate(`/course/${currentCourse.id}`);
      } else {
        navigate('/');
      }
      return;
    }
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
  const isSubPage = isSettingsPage || isShortcutsPage;

  // Curriculum visibility calculation for header module toggle
  const isCurriculumVisible = useMemo(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) return true;
    if (isCurriculumManualOpen !== null) return isCurriculumManualOpen;
    if (curriculumPreference === 'hidden') return false;
    return true;
  }, [isCurriculumManualOpen, curriculumPreference]);

  return (
    <>
      <header className="app-top-navbar">
        <div className="nav-cluster-left">
          {isCoursePage || isSubPage ? (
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
            <button
              className={`nav-hamburger-btn ${isOpen ? 'active' : ''}`}
              onClick={toggleMenu}
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
              title={isOpen ? 'Close Menu (Esc)' : 'Open Menu'}
              type="button"
            >
              <span className="hamburger-icon-wrap">
                <Icon name={isOpen ? 'close' : 'menu'} size={19} />
              </span>
            </button>
          )}

          {isCoursePage ? (
            <div className="nav-course-title-wrap">
              <span className="nav-course-name" title={currentCourse.title}>
                {currentCourse.title}
              </span>
              <span className="nav-course-stats desktop-only-inline">
                &bull; {currentCourse.total_sections} Modules &bull; {currentCourse.total_lessons} Lectures
              </span>
            </div>
          ) : isSubPage ? (
            <div className="nav-course-title-wrap">
              <span className="nav-course-name">
                {isSettingsPage ? 'Settings' : 'Keyboard Shortcuts'}
              </span>
            </div>
          ) : (
            <div
              className="nav-brand-title-wrap desktop-only-flex"
              onClick={handleHomeClick}
              title="CodeMoth Home"
              role="button"
              tabIndex={0}
            >
              <span className="nav-brand-text">CODEMOTH</span>
            </div>
          )}
        </div>

        <div className="nav-cluster-right">
          {isCoursePage && (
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

          {isSettingsPage ? (
            <div className="nav-action-spacer" aria-hidden="true" />
          ) : (
            <button
              type="button"
              className={`nav-action-icon-btn ${isSettingsPage ? 'active' : ''}`}
              onClick={() => navigate('/settings')}
              title="Settings & Themes"
              aria-label="Settings"
            >
              <Icon name="settings" size={17} />
            </button>
          )}
        </div>

        {isAutoTheme && (
          <div className="nav-theme-cycle-track" aria-hidden="true">
            <span
              key={themeIndex}
              className="nav-theme-cycle-fill"
              style={{ animationDuration: `${THEME_CYCLE_INTERVAL}ms` }}
            />
          </div>
        )}
      </header>

      <div
        className={`drawer-backdrop-overlay ${isOpen ? 'visible' : ''}`}
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />

      <aside
        ref={drawerRef}
        className={`category-drawer-sidebar ${isOpen ? 'open' : ''}`}
        onKeyDown={handleDrawerKeyDown}
      >
        <div className="drawer-header-bar">
          <button className="drawer-home-nav-btn" onClick={handleHomeClick} title="Return to Home">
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

        <div className="drawer-scroll-body">
          <div className="drawer-section-label">
            <span>LIBRARY</span>
          </div>
          <nav className="drawer-nav-list">
            <button
              className={`drawer-nav-item ${!isSubPage && !isCoursePage ? 'active' : ''}`}
              onClick={handleHomeClick}
            >
              <div className="drawer-item-icon">
                <Icon name="layers" size={16} />
              </div>
              <span className="drawer-item-title">All Courses</span>
            </button>
          </nav>

          <div className="drawer-section-label" style={{ marginTop: '24px' }}>
            <span>PREFERENCES</span>
          </div>
          <nav className="drawer-nav-list">
            <button
              className={`drawer-nav-item ${isShortcutsPage ? 'active' : ''}`}
              onClick={() => {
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

        <div className="drawer-footer-box">
          <button
            type="button"
            className="drawer-theme-pill"
            onClick={() => {
              setIsOpen(false);
              navigate('/settings');
            }}
            title="Open Settings to customize theme"
          >
            <span className="theme-indicator-dot" />
            <span className="theme-indicator-text">{THEME_NAMES[theme] || theme}</span>
            <Icon name="chevron-right" size={13} className="drawer-theme-arrow" />
          </button>
        </div>
      </aside>
    </>
  );
};
