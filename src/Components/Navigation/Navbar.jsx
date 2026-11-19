import React, { useState } from 'react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

export const Navbar = () => {
  const {
    theme,
    changeTheme,
    isAutoTheme,
    toggleAutoTheme,
    soundOn,
    toggleSound,
    setIsCmdOpen,
    closeCourse,
  } = useCourse();

  const [showThemeMenu, setShowThemeMenu] = useState(false);

  const THEMES = [
    { key: 'obsidian', label: 'Obsidian Void (OLED)', icon: 'moon', color: '#38bdf8' },
    { key: 'cyber-amber', label: 'Cyber Amber', icon: 'zap', color: '#f59e0b' },
    { key: 'matrix-emerald', label: 'Terminal Matrix', icon: 'terminal', color: '#10b981' },
    { key: 'synthwave', label: 'Synthwave Neon', icon: 'sparkles', color: '#d946ef' }
  ];

  return (
    <header className="navbar-root">
      <div className="navbar-container">
        {/* BRAND / LOGO - STANDARD CODING LOGO </> & UNLOCKED WORLD */}
        <div className="navbar-brand-section" onClick={closeCourse} title="Unlocked World Home">
          <div className="coding-logo-symbol">
            &lt;/&gt;
          </div>
          <div className="brand-titles">
            <div className="brand-main-title">
              UNLOCKED WORLD <span className="edition-badge">PRO</span>
            </div>
          </div>
        </div>

        {/* CENTER SEARCH BAR (CLICK OPENS CMD+K) */}
        <div className="navbar-search-section">
          <button className="navbar-cmd-trigger" onClick={() => setIsCmdOpen(true)}>
            <Icon name="search" size={15} className="text-dim" />
            <span className="cmd-prompt-text">Search 36k+ lectures across all batches...</span>
            <kbd className="cmd-shortcut-tag">Ctrl+K</kbd>
          </button>
        </div>

        {/* RIGHT CONTROLS */}
        <div className="navbar-actions-section">
          {/* Audio SFX Toggle */}
          <button
            className={`btn-nav-icon ${soundOn ? 'active' : ''}`}
            onClick={toggleSound}
            title={`Web Audio Feedback: ${soundOn ? 'ON' : 'MUTED'}`}
          >
            <Icon name={soundOn ? 'sound-on' : 'sound-off'} size={16} />
          </button>

          {/* Theme Dropdown */}
          <div className="theme-switcher-wrapper">
            <button
              className="btn-nav-icon"
              onClick={() => setShowThemeMenu(m => !m)}
              title="Theme Matrix"
            >
              <Icon name="sparkles" size={16} />
            </button>

            {showThemeMenu && (
              <div className="theme-dropdown-menu" onClick={e => e.stopPropagation()}>
                <div className="theme-dropdown-header">
                  <span className="dropdown-label">THEME MATRIX</span>
                  <button
                    className={`btn-auto-cycle-toggle ${isAutoTheme ? 'active' : ''}`}
                    onClick={toggleAutoTheme}
                    title={isAutoTheme ? 'Pause automatic theme loop' : 'Resume automatic theme loop'}
                  >
                    <Icon name={isAutoTheme ? 'zap' : 'sparkles'} size={11} />
                    <span>{isAutoTheme ? 'Loop: ON' : 'Loop: OFF'}</span>
                  </button>
                </div>
                {THEMES.map(t => (
                  <button
                    key={t.key}
                    className={`theme-option-row ${theme === t.key ? 'active' : ''}`}
                    onClick={() => {
                      changeTheme(t.key);
                      setShowThemeMenu(false);
                    }}
                  >
                    <span className="theme-color-dot" style={{ backgroundColor: t.color }}></span>
                    <span className="theme-name">{t.label}</span>
                    {theme === t.key && <Icon name="check" size={13} className="text-amber" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
