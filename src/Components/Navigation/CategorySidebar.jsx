import React, { useMemo } from 'react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

export const CATEGORIES = [
  { key: 'all', name: 'All Courses', icon: 'layers' },
  { key: 'projects', name: 'Projects', icon: 'folder-code' },
  { key: 'java', name: 'Java (DSA)', icon: 'coffee' },
  { key: 'cpp', name: 'C++ (DSA & STL)', icon: 'terminal' },
  { key: 'javascript', name: 'JavaScript (MERN)', icon: 'globe' },
  { key: 'python', name: 'Python (AI/ML)', icon: 'brain' },
  { key: 'aptitude', name: 'Aptitude & Logic', icon: 'target' }
];

export const CategorySidebar = () => {
  const {
    coursesMeta,
    selectedCategory,
    setSelectedCategory,
    bookmarks,
    closeCourse,
    currentCourse,
    theme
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

  const handleSelectCategory = (catKey) => {
    playUiClick();
    if (document.startViewTransition) {
      document.startViewTransition(() => {
        setSelectedCategory(catKey);
        if (currentCourse) {
          closeCourse();
        }
      });
    } else {
      setSelectedCategory(catKey);
      if (currentCourse) {
        closeCourse();
      }
    }
  };

  const handleBrandClick = () => {
    playUiClick();
    if (document.startViewTransition) {
      document.startViewTransition(() => {
        setSelectedCategory('all');
        if (currentCourse) {
          closeCourse();
        }
      });
    } else {
      setSelectedCategory('all');
      if (currentCourse) {
        closeCourse();
      }
    }
  };

  const THEME_NAMES = {
    'obsidian': 'Obsidian Void',
    'cyber-amber': 'Cyber Amber',
    'matrix-emerald': 'Terminal Matrix',
    'synthwave': 'Synthwave Neon'
  };

  return (
    <aside className="category-sidebar-root">
      {/* BRAND / LOGO AT TOP OF SIDEBAR */}
      <div className="sidebar-brand-box" onClick={handleBrandClick} title="Home / Reset Catalog">
        <div className="sidebar-brand-logo">
          &lt;/&gt;
        </div>
        <div className="sidebar-brand-info">
          <div className="sidebar-brand-name">
            UNLOCKED WORLD <span className="edition-badge">PRO</span>
          </div>
          <div className="sidebar-brand-sub">36,161+ Lectures Unlocked</div>
        </div>
      </div>

      {/* CATEGORIES SECTION */}
      <div className="sidebar-scroll-area">
        <div className="sidebar-group-title">
          <span>CATEGORIES &amp; STACKS</span>
        </div>

        <nav className="sidebar-nav-list">
          {CATEGORIES.map(cat => {
            const isActive = selectedCategory === cat.key;
            const count = categoryCounts[cat.key] || 0;

            return (
              <button
                key={cat.key}
                className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleSelectCategory(cat.key)}
              >
                <div className="sidebar-item-icon-box">
                  <Icon name={cat.icon} size={15} />
                </div>
                <span className="sidebar-item-label">{cat.name}</span>
                {count > 0 && <span className="sidebar-item-count">{count}</span>}
              </button>
            );
          })}
        </nav>

        {/* LIBRARY / SAVED */}
        <div className="sidebar-group-title" style={{ marginTop: '22px' }}>
          <span>PERSONAL LIBRARY</span>
        </div>
        <nav className="sidebar-nav-list">
          <button
            className={`sidebar-nav-item ${selectedCategory === 'saved' ? 'active' : ''}`}
            onClick={() => handleSelectCategory('saved')}
          >
            <div className="sidebar-item-icon-box">
              <Icon name="heart" size={15} />
            </div>
            <span className="sidebar-item-label">Saved Lectures</span>
            <span className="sidebar-item-count">{bookmarks.length}</span>
          </button>
        </nav>
      </div>

      {/* FOOTER & LIVE THEME LOOP INDICATOR */}
      <div className="sidebar-footer-box">
        <div className="sidebar-theme-indicator" title="Theme loops smoothly with hero banner phrases">
          <span className="theme-indicator-dot" />
          <span className="theme-indicator-text">{THEME_NAMES[theme] || theme}</span>
        </div>
        <div className="sidebar-stats-row">
          <span>64 Batches</span>
          <span className="dot-sep">&bull;</span>
          <span>100% Free</span>
        </div>
      </div>
    </aside>
  );
};
