import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { getFullSearchIndex } from '../../utils/courseApi';
import { playUiClick } from '../../utils/audio';

function highlightMatch(text, query) {
  if (!query || !text) return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return text;
  return (
    <>
      {text.substring(0, idx)}
      <mark className="cmd-search-mark">{text.substring(idx, idx + query.length)}</mark>
      {text.substring(idx + query.length)}
    </>
  );
}

export const CommandPalette = () => {
  const navigate = useNavigate();
  const {
    isCmdOpen,
    setIsCmdOpen,
    cmdInitialQuery,
    setCmdInitialQuery,
    coursesMeta,
    openCourse,
    changeTheme,
    resumeData,
    toggleCurriculum,
    exportUserDataBackup
  } = useCourse();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [fullData, setFullData] = useState([]);
  const [isSearchingFull, setIsSearchingFull] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('unlocked_recent_searches') || '[]');
    } catch (e) {
      return [];
    }
  });

  const inputRef = useRef(null);
  const activeItemRef = useRef(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 768px)');
    const handleChange = (e) => setIsMobileViewport(e.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Focus and initialize query when command palette opens (defer lecture index fetch until user types)
  useEffect(() => {
    if (isCmdOpen) {
      if (inputRef.current) inputRef.current.focus();
      setQuery(cmdInitialQuery || '');
      setSelectedIndex(0);
      if (cmdInitialQuery && setCmdInitialQuery) {
        setCmdInitialQuery('');
      }

      try {
        setRecentSearches(JSON.parse(localStorage.getItem('unlocked_recent_searches') || '[]'));
      } catch (e) {}
    }
  }, [isCmdOpen]);

  // Lazy-load slim lecture search index only when the user actually searches
  useEffect(() => {
    const trimmed = query.trim();
    if (!isCmdOpen || trimmed.length < 2 || fullData.length > 0) return;

    let cancelled = false;
    setIsSearchingFull(true);
    getFullSearchIndex().then(data => {
      if (!cancelled) {
        setFullData(data);
        setIsSearchingFull(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isCmdOpen, query, fullData.length]);

  // Keep selected item visible while navigating with arrow keys
  useEffect(() => {
    if (activeItemRef.current) {
      activeItemRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  const saveRecentSearch = (item) => {
    try {
      const existing = JSON.parse(localStorage.getItem('unlocked_recent_searches') || '[]');
      const filtered = existing.filter(e => e.id !== item.id);
      const updated = [{ id: item.id, title: item.title, subtitle: item.subtitle, type: item.type, icon: item.icon }, ...filtered].slice(0, 5);
      localStorage.setItem('unlocked_recent_searches', JSON.stringify(updated));
      setRecentSearches(updated);
    } catch (e) {}
  };

  // Compute matched items
  const results = useMemo(() => {
    const q = query.toLowerCase().trim();

    // Executable System Actions
    const systemActions = [
      {
        type: 'action',
        id: 'act-resume',
        title: resumeData ? `Resume: ${resumeData.lessonTitle}` : 'Resume Last Active Stream',
        subtitle: resumeData?.courseTitle || 'Jump straight back to your active lecture',
        icon: 'play',
        run: () => {
          if (resumeData) {
            openCourse(resumeData.courseId, resumeData.flatIndex);
            navigate(`/course/${resumeData.courseId}`);
          }
        }
      },
      {
        type: 'action',
        id: 'act-shortcuts',
        title: '> View Keyboard Shortcuts',
        subtitle: 'Master fast keyboard workflow (VLC, YouTube & Pro controls)',
        icon: 'terminal',
        run: () => navigate('/shortcuts')
      },
      {
        type: 'action',
        id: 'act-curriculum',
        title: '> Toggle Curriculum Sidebar',
        subtitle: 'Show or hide lecture directory list',
        icon: 'layers',
        run: () => toggleCurriculum()
      },
      {
        type: 'action',
        id: 'act-export',
        title: '> Export Learning Data (.json)',
        subtitle: 'Download complete progress and playback settings backup',
        icon: 'download',
        run: () => exportUserDataBackup()
      },
      {
        type: 'action',
        id: 'act-theme-obsidian',
        title: 'Theme: Obsidian Void (OLED Pro)',
        subtitle: 'Deep OLED black with cyan neon accents',
        icon: 'moon',
        run: () => changeTheme('obsidian')
      },
      {
        type: 'action',
        id: 'act-theme-cyber',
        title: 'Theme: Cyber Amber',
        subtitle: 'High-contrast cyber black with signature amber glow',
        icon: 'zap',
        run: () => changeTheme('cyber-amber')
      },
      {
        type: 'action',
        id: 'act-theme-matrix',
        title: 'Theme: Terminal Matrix',
        subtitle: 'Emerald phosphor green monochrome aesthetic',
        icon: 'terminal',
        run: () => changeTheme('matrix-emerald')
      }
    ];

    if (!q) {
      return systemActions;
    }

    // Filter system actions
    const filteredActions = systemActions.filter(
      a => a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)
    );

    // Search courses by name
    const matchedCourses = (coursesMeta || [])
      .filter(c => (c.title && c.title.toLowerCase().includes(q)) || (c.language_name && c.language_name.toLowerCase().includes(q)))
      .slice(0, 6)
      .map(c => ({
        type: 'course',
        id: c.id,
        title: c.title,
        subtitle: `${c.language_name || 'Engineering'} • ${c.total_lessons || 0} Lectures • ${c.total_sections || 0} Modules`,
        icon: 'layers',
        run: () => {
          openCourse(c.id);
          navigate(`/course/${c.id}`);
        }
      }));

    // Search deep lectures inside slim search-index.json ([secTitle, [[num, title, isPdf], ...]])
    let matchedLessons = [];
    if (fullData.length > 0 && q.length >= 2) {
      for (const course of fullData) {
        if (!course.sections) continue;
        let flatIdx = 0;
        for (const sec of course.sections) {
          const secTitle = sec[0];
          const lessons = sec[1] || [];
          for (const l of lessons) {
            const lessonNum = l[0];
            const lessonTitle = l[1];
            const isPdf = l[2] === 1;
            if (lessonTitle && lessonTitle.toLowerCase().includes(q)) {
              matchedLessons.push({
                type: 'lesson',
                id: `${course.id}_${lessonNum}`,
                title: lessonTitle,
                subtitle: `${course.title} • Module: ${secTitle}`,
                icon: isPdf ? 'file-text' : 'play',
                run: () => {
                  openCourse(course.id, flatIdx);
                  navigate(`/course/${course.id}?lesson=${lessonNum}`);
                }
              });
              if (matchedLessons.length >= 10) break;
            }
            flatIdx++;
          }
          if (matchedLessons.length >= 10) break;
        }
        if (matchedLessons.length >= 10) break;
      }
    }

    return [...filteredActions, ...matchedCourses, ...matchedLessons].slice(0, 15);
  }, [query, coursesMeta, fullData, resumeData, changeTheme, openCourse, toggleCurriculum, exportUserDataBackup, navigate]);

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key.toLowerCase() === 'n')) {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % Math.max(1, results.length));
    } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key.toLowerCase() === 'p')) {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + results.length) % Math.max(1, results.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        playUiClick();
        saveRecentSearch(results[selectedIndex]);
        results[selectedIndex].run();
        setIsCmdOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsCmdOpen(false);
    }
  };

  if (!isCmdOpen) return null;

  return (
    <div className="cmd-backdrop" onClick={() => setIsCmdOpen(false)}>
      <div className="cmd-palette-box" onClick={e => e.stopPropagation()}>
        {/* INPUT HEADER */}
        <div className="cmd-input-row">
          <Icon name="terminal" size={18} className="cmd-terminal-icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={isMobileViewport ? 'Search 36k+ lectures...' : 'Type a command or search 36k+ lectures...'}
            className="cmd-input-field"
            autoComplete="off"
            spellCheck="false"
          />
          <kbd className="cmd-esc-tag desktop-only-inline" onClick={() => setIsCmdOpen(false)}>ESC</kbd>
          <button
            type="button"
            className="cmd-mobile-close-btn"
            onClick={() => setIsCmdOpen(false)}
            aria-label="Close search"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {/* RESULTS LIST */}
        <div className="cmd-results-list">
          {isSearchingFull && query && (
            <div className="cmd-loading-tag">
              <span className="pulse-dot"></span> Searching deep lecture database...
            </div>
          )}

          {results.length === 0 ? (
            <div className="cmd-empty-state">
              <Icon name="search" size={24} className="text-dim" />
              <span>No results found for &ldquo;{query}&rdquo;</span>
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = selectedIndex === idx;
              return (
                <div
                  key={item.id}
                  ref={isSelected ? activeItemRef : null}
                  className={`cmd-item-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    playUiClick();
                    saveRecentSearch(item);
                    item.run();
                    setIsCmdOpen(false);
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                >
                  <div className="cmd-item-icon">
                    <Icon name={item.icon} size={15} />
                  </div>
                  <div className="cmd-item-info">
                    <span className="cmd-item-title">
                      {highlightMatch(item.title, query)}
                    </span>
                    <span className="cmd-item-subtitle">{item.subtitle}</span>
                  </div>
                  <div className="cmd-item-meta">
                    <span className="cmd-type-badge">{item.type.toUpperCase()}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* PALETTE FOOTER */}
        <div className="cmd-footer-bar">
          <div className="cmd-shortcuts-guide">
            <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
            <span><kbd>↵</kbd> Select</span>
            <span><kbd>ESC</kbd> Close</span>
          </div>
          {recentSearches.length > 0 && !query && (
            <span className="cmd-recent-hint">Tip: Use arrow keys to execute instant actions</span>
          )}
        </div>
      </div>
    </div>
  );
};
