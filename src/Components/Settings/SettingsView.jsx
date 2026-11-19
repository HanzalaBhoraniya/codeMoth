import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

export const SettingsView = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const {
    theme,
    isAutoTheme,
    toggleAutoTheme,
    selectThemeManual,
    soundOn,
    toggleSound,
    progressData,
    bookmarks,
    showToast,
    curriculumPreference,
    setCurriculumPreference,
    seekStepSeconds,
    setSeekStepSeconds,
    exportUserDataBackup,
    importUserDataBackup
  } = useCourse();

  // Local state for auto-advance preference
  const [autoAdvance, setAutoAdvance] = useState(() => {
    return localStorage.getItem('unlocked_auto_advance') !== 'false';
  });

  const handleToggleAutoAdvance = () => {
    playUiClick();
    setAutoAdvance(prev => {
      const next = !prev;
      localStorage.setItem('unlocked_auto_advance', next ? 'true' : 'false');
      showToast(next ? 'Auto-play next lecture: ENABLED' : 'Auto-play next lecture: DISABLED');
      return next;
    });
  };

  const [showResetModal, setShowResetModal] = useState(false);

  const handleClearProgress = () => {
    playUiClick();
    setShowResetModal(true);
  };

  const handleConfirmReset = () => {
    playUiClick();
    localStorage.removeItem('unlocked_course_progress');
    localStorage.removeItem('unlocked_bookmarks');
    localStorage.removeItem('apna_elite_progress');
    localStorage.removeItem('apna_elite_bookmarks');
    localStorage.removeItem('unlocked_playback_sessions');
    localStorage.removeItem('apna_elite_notes');
    window.location.reload();
  };

  const THEMES_LIST = [
    {
      id: 'obsidian',
      name: 'Obsidian Void',
      tag: 'Deep Black',
      desc: 'Minimalist dark interface with crisp cyan accents.',
      bg: '#05070e',
      accent: '#38bdf8',
      orb: 'rgba(56, 189, 248, 0.15)'
    },
    {
      id: 'cyber-amber',
      name: 'Cyber Amber',
      tag: 'Warm Amber',
      desc: 'High-contrast obsidian background with vibrant amber accents.',
      bg: '#0a0805',
      accent: '#f59e0b',
      orb: 'rgba(245, 158, 11, 0.15)'
    },
    {
      id: 'matrix-emerald',
      name: 'Terminal Matrix',
      tag: 'Phosphor Green',
      desc: 'Clean terminal aesthetic with phosphor emerald green highlights.',
      bg: '#040d08',
      accent: '#10b981',
      orb: 'rgba(16, 185, 129, 0.15)'
    },
    {
      id: 'synthwave',
      name: 'Synthwave Neon',
      tag: 'Neon Violet',
      desc: 'Futuristic dark violet space with glowing magenta accents.',
      bg: '#0d0514',
      accent: '#d946ef',
      orb: 'rgba(217, 70, 239, 0.15)'
    }
  ];

  // Calculate total completed lectures
  const totalCompleted = Object.values(progressData || {}).reduce((acc, curr) => {
    return acc + (curr?.completedLessons?.length || 0);
  }, 0);

  return (
    <div className="settings-page-container">
      <div className="settings-content-wrap">
        {/* HEADER */}
        <div className="settings-page-header">
          <div className="settings-header-icon-wrap">
            <Icon name="settings" size={28} />
          </div>
          <div>
            <h1 className="settings-page-title">Settings</h1>
            <p className="settings-page-sub">
              Manage interface theme, video playback, and audio preferences.
            </p>
          </div>
        </div>

        {/* 1. THEME & DISPLAY SECTION */}
        <section className="settings-card-section">
          <div className="settings-section-head">
            <Icon name="sliders" size={18} className="settings-section-icon" />
            <div>
              <h2 className="settings-section-title">Theme & Appearance</h2>
              <p className="settings-section-desc">Select an interface theme or enable automatic cycling.</p>
            </div>
          </div>

          <div className="settings-control-row">
            <div className="control-info">
              <span className="control-title">Auto-Cycle Themes</span>
              <span className="control-desc">
                Smoothly morphs between all 4 palettes every 30 seconds with calm transitions.
              </span>
            </div>
            <button
              type="button"
              className={`btn-toggle-switch ${isAutoTheme ? 'active' : ''}`}
              onClick={() => toggleAutoTheme()}
              aria-label="Toggle theme auto cycle"
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="settings-themes-grid">
            {THEMES_LIST.map((t) => {
              const isSelected = theme === t.id;
              return (
                <div
                  key={t.id}
                  className={`theme-card-option ${isSelected ? 'selected' : ''}`}
                  onClick={() => selectThemeManual(t.id)}
                >
                  <div className="theme-card-preview" style={{ background: t.bg }}>
                    <div className="theme-preview-orb" style={{ background: t.orb }} />
                    <div className="theme-preview-chip" style={{ background: t.accent }} />
                  </div>
                  <div className="theme-card-meta">
                    <div className="theme-card-top">
                      <span className="theme-card-name">{t.name}</span>
                      <span className="theme-card-tag">{t.tag}</span>
                    </div>
                    <p className="theme-card-desc">{t.desc}</p>
                  </div>
                  {isSelected && (
                    <div className="theme-card-check">
                      <Icon name="check" size={14} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. CURRICULUM SIDEBAR BEHAVIOR */}
        <section className="settings-card-section">
          <div className="settings-section-head">
            <Icon name="layers" size={18} className="settings-section-icon" />
            <div>
              <h2 className="settings-section-title">Curriculum Sidebar Behavior</h2>
              <p className="settings-section-desc">Choose how the curriculum drawer interacts with lecture video playback.</p>
            </div>
          </div>

          <div className="curriculum-mode-options-grid">
            {[
              {
                id: 'always',
                title: 'Always Visible (Default)',
                tag: 'Default',
                desc: 'Keeps the curriculum sidebar permanently visible on the side during playback.'
              },
              {
                id: 'auto',
                title: 'Auto-Focus Mode',
                tag: 'Focused',
                desc: 'Auto-collapses curriculum when video is playing for maximum focus; slides back in when video is paused.'
              },
              {
                id: 'hidden',
                title: 'Always Collapsed / On-Demand',
                tag: 'Minimal',
                desc: 'Keeps the curriculum sidebar closed by default to give maximum width to the video player.'
              }
            ].map(opt => {
              const isSelected = curriculumPreference === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`curriculum-mode-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    playUiClick();
                    setCurriculumPreference(opt.id);
                    showToast(`Curriculum mode set to: ${opt.title}`);
                  }}
                >
                  <div className="curriculum-card-head">
                    <span className="curriculum-card-title">{opt.title}</span>
                    <span className="curriculum-card-tag">{opt.tag}</span>
                  </div>
                  <p className="curriculum-card-desc">{opt.desc}</p>
                  {isSelected && (
                    <div className="curriculum-card-check">
                      <Icon name="check" size={14} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. AUDIO & FEEDBACK SECTION */}
        <section className="settings-card-section">
          <div className="settings-section-head">
            <Icon name="sound-on" size={18} className="settings-section-icon" />
            <div>
              <h2 className="settings-section-title">Interface Audio</h2>
              <p className="settings-section-desc">Auditory feedback when interacting with buttons and navigation.</p>
            </div>
          </div>

          <div className="settings-control-row">
            <div className="control-info">
              <span className="control-title">Sound Effects</span>
              <span className="control-desc">
                Play subtle click sounds on interactions.
              </span>
            </div>
            <button
              type="button"
              className={`btn-toggle-switch ${soundOn ? 'active' : ''}`}
              onClick={toggleSound}
              aria-label="Toggle interface sounds"
            >
              <span className="switch-thumb" />
            </button>
          </div>
        </section>

        {/* 3. VIDEO PLAYBACK PREFERENCES */}
        <section className="settings-card-section">
          <div className="settings-section-head">
            <Icon name="play" size={18} className="settings-section-icon" />
            <div>
              <h2 className="settings-section-title">Video Playback</h2>
              <p className="settings-section-desc">Continuous playback and streaming defaults.</p>
            </div>
          </div>

          <div className="settings-control-row">
            <div className="control-info">
              <span className="control-title">Auto-Play Next Lecture</span>
              <span className="control-desc">
                Automatically loads the next lecture in the curriculum after the current video concludes.
              </span>
            </div>
            <button
              type="button"
              className={`btn-toggle-switch ${autoAdvance ? 'active' : ''}`}
              onClick={handleToggleAutoAdvance}
              aria-label="Toggle auto advance"
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="settings-control-row">
            <div className="control-info">
              <span className="control-title">Arrow Keys Skip Duration</span>
              <span className="control-desc">
                Seconds to skip backward (←) or forward (→) when pressing the arrow keys during video playback.
              </span>
            </div>
            <div className="settings-pills-group">
              {[5, 10, 15, 30, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`btn-setting-pill ${seekStepSeconds === sec ? 'active' : ''}`}
                  onClick={() => {
                    playUiClick();
                    setSeekStepSeconds(sec);
                    showToast(`Arrow key skip interval set to ${sec}s`);
                  }}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 4. LEARNING STATS & STORAGE */}
        <section className="settings-card-section">
          <div className="settings-section-head">
            <Icon name="layers" size={18} className="settings-section-icon" />
            <div>
              <h2 className="settings-section-title">Local Data & Progress</h2>
              <p className="settings-section-desc">Summary of course progress and bookmark data stored in this browser.</p>
            </div>
          </div>

          <div className="settings-stats-row">
            <div className="settings-stat-box">
              <span className="stat-number">{totalCompleted}</span>
              <span className="stat-label">Completed Lectures</span>
            </div>
            <div className="settings-stat-box">
              <span className="stat-number">{bookmarks.length}</span>
              <span className="stat-label">Saved Bookmarks</span>
            </div>
            <div className="settings-stat-box">
              <span className="stat-number">64</span>
              <span className="stat-label">Active Batches</span>
            </div>
          </div>

          <div className="settings-control-row" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <div className="control-info">
              <span className="control-title">Reset Learning History</span>
              <span className="control-desc">
                Clear all lecture completion checkmarks and saved bookmarks stored in this browser.
              </span>
            </div>
            <button
              type="button"
              className="btn-danger-minimal"
              onClick={handleClearProgress}
            >
              Reset Progress
            </button>
          </div>
        </section>

        {/* 5. DATA BACKUP & RESTORE SECTION */}
        <section className="settings-card-section">
          <div className="settings-section-head">
            <Icon name="database" size={18} className="settings-section-icon" />
            <div>
              <h2 className="settings-section-title">Data Backup & Migration</h2>
              <p className="settings-section-desc">
                Export and restore your completed lectures, bookmarks, and preferences as a portable JSON file to prevent browser cache data loss.
              </p>
            </div>
          </div>

          <div className="backup-action-cards-grid">
            {/* EXPORT CARD */}
            <div className="backup-action-card">
              <div className="backup-card-head">
                <div className="backup-icon-circle">
                  <Icon name="download" size={18} />
                </div>
                <div>
                  <h3 className="backup-card-title">Export Backup (JSON)</h3>
                  <p className="backup-card-desc">
                    Saves all {totalCompleted} completed lectures, {bookmarks.length} bookmarks, batch last-watched states, and settings into a single file.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-backup-action btn-export"
                onClick={exportUserDataBackup}
              >
                <Icon name="download" size={14} />
                <span>Export Progress File</span>
              </button>
            </div>

            {/* IMPORT CARD */}
            <div className="backup-action-card">
              <div className="backup-card-head">
                <div className="backup-icon-circle">
                  <Icon name="upload" size={18} />
                </div>
                <div>
                  <h3 className="backup-card-title">Import Backup (JSON)</h3>
                  <p className="backup-card-desc">
                    Restore your saved progress and configuration from a previously exported backup file.
                  </p>
                </div>
              </div>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    importUserDataBackup(file);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                className="btn-backup-action btn-import"
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="upload" size={14} />
                <span>Choose Backup File</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* CONFIRMATION DIALOG FOR PROGRESS RESET */}
      {showResetModal && (
        <div className="reset-confirm-backdrop" onClick={() => setShowResetModal(false)}>
          <div className="reset-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon-wrap">
              <Icon name="alert-triangle" size={32} />
            </div>
            <h3 className="confirm-title">Reset All Progress?</h3>
            <p className="confirm-desc">
              This will permanently delete all completed lectures, bookmarks, notes, and playback sessions stored in this browser. We recommend exporting a JSON backup first.
            </p>
            <div className="confirm-actions-row">
              <button
                type="button"
                className="btn-confirm-cancel"
                onClick={() => setShowResetModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-confirm-danger"
                onClick={handleConfirmReset}
              >
                Yes, Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
