import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCourse, THEME_CYCLE } from '../../context/CourseContext';

const CHORD_TIMEOUT_MS = 1200;

export const KeyboardController = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    theme,
    selectThemeManual,
    toggleAutoTheme,
    resumeData,
    openCourse,
    closeCourse,
    currentCourse,
    toggleCurriculum,
    isCmdOpen,
    isSupportModalOpen,
    setIsSupportModalOpen,
    showToast
  } = useCourse();

  const [chordActive, setChordActive] = useState(false);
  const chordTimerRef = useRef(null);

  const clearChord = () => {
    setChordActive(false);
    delete document.documentElement.dataset.kbdChord;
    if (chordTimerRef.current) {
      clearTimeout(chordTimerRef.current);
      chordTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      delete document.documentElement.dataset.kbdChord;
      if (chordTimerRef.current) clearTimeout(chordTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const isTypingTarget = (el) => {
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handleKeyDown = (e) => {
      // Ctrl+B / Cmd+B: toggle sidebar (curriculum sidebar in courses, navigation drawer elsewhere)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        clearChord();
        if (location.pathname.startsWith('/course/') && currentCourse) {
          toggleCurriculum();
        } else {
          window.dispatchEvent(new CustomEvent('codemoth:toggle-drawer'));
        }
        return;
      }

      // Let inputs & modals handle their own keys (except Escape to blur)
      if (isTypingTarget(document.activeElement)) {
        if (e.key === 'Escape') {
          clearChord();
          document.activeElement.blur();
        }
        return;
      }

      if (isCmdOpen || isSupportModalOpen) {
        clearChord();
        return;
      }

      // Alt+Left: smart back from anywhere without mouse
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        clearChord();
        if (currentCourse) {
          closeCourse();
          navigate('/');
        } else if (location.pathname !== '/') {
          if (window.history.state && window.history.state.idx > 0) {
            navigate(-1);
          } else {
            navigate('/');
          }
        }
        return;
      }

      // Alt+M: toggle navigation drawer from anywhere
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        clearChord();
        window.dispatchEvent(new CustomEvent('codemoth:toggle-drawer'));
        return;
      }

      // Ignore browser/OS modifier shortcuts
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const key = e.key;
      const lower = key.toLowerCase();
      const isCoursePage = location.pathname.startsWith('/course/') && Boolean(currentCourse);

      // 1. Handle active "g" navigation chord (g + h/s/r/k/,)
      if (chordActive) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setChordActive(false);
        if (chordTimerRef.current) {
          clearTimeout(chordTimerRef.current);
          chordTimerRef.current = null;
        }
        setTimeout(() => {
          delete document.documentElement.dataset.kbdChord;
        }, 0);

        if (lower === 'h') {
          if (currentCourse) closeCourse();
          navigate('/');
        } else if (lower === 'r') {
          if (resumeData) {
            openCourse(resumeData.courseId, typeof resumeData.flatIndex === 'number' ? resumeData.flatIndex : null);
            navigate(`/course/${resumeData.courseId}`);
          } else {
            showToast('No recent lecture to resume yet');
          }
        } else if (lower === 'k') {
          navigate('/shortcuts');
        } else if (key === ',') {
          navigate('/settings');
        }
        return;
      }

      // 2. Start "g" navigation chord (when not pressing Shift/Escape)
      if (lower === 'g' && !e.shiftKey) {
        e.preventDefault();
        document.documentElement.dataset.kbdChord = 'g';
        setChordActive(true);
        if (chordTimerRef.current) clearTimeout(chordTimerRef.current);
        chordTimerRef.current = setTimeout(() => {
          setChordActive(false);
          delete document.documentElement.dataset.kbdChord;
          chordTimerRef.current = null;
        }, CHORD_TIMEOUT_MS);
        return;
      }

      // 3. Global theme power controls (Shift+T cycle theme, Shift+A toggle auto-theme)
      if (e.shiftKey && lower === 't') {
        e.preventDefault();
        const currIdx = THEME_CYCLE.indexOf(theme);
        const nextTheme = THEME_CYCLE[(currIdx + 1) % THEME_CYCLE.length];
        selectThemeManual(nextTheme);
        return;
      }
      if (e.shiftKey && lower === 'a') {
        e.preventDefault();
        toggleAutoTheme();
        return;
      }

      // 4. "?" opens Keyboard Shortcuts page on non-course views (course player has its own '?' overlay)
      if (key === '?' && !isCoursePage) {
        e.preventDefault();
        if (location.pathname === '/shortcuts') {
          if (window.history.state && window.history.state.idx > 0) {
            navigate(-1);
          } else {
            navigate('/');
          }
        } else {
          navigate('/shortcuts');
        }
        return;
      }

      // 5. Escape returns from subpages (/settings, /shortcuts) when no modal/drawer is open
      if (key === 'Escape') {
        if (document.querySelector('.category-drawer-sidebar.open')) return;
        if (document.querySelector('.modal-backdrop-cyber')) return;
        if (isSupportModalOpen) {
          setIsSupportModalOpen(false);
          return;
        }
        if (location.pathname === '/settings' || location.pathname === '/shortcuts') {
          e.preventDefault();
          if (window.history.state && window.history.state.idx > 0) {
            navigate(-1);
          } else {
            navigate('/');
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    chordActive,
    location.pathname,
    currentCourse,
    toggleCurriculum,
    closeCourse,
    openCourse,
    resumeData,
    navigate,
    isCmdOpen,
    isSupportModalOpen,
    setIsSupportModalOpen,
    theme,
    selectThemeManual,
    toggleAutoTheme,
    showToast
  ]);

  if (!chordActive) return null;

  return (
    <div className="kbd-chord-toast" role="status" aria-live="polite">
      <kbd className="kbd-chord-key">g</kbd>
      <span className="kbd-chord-arrow">&rarr;</span>
      <span className="kbd-chord-option"><kbd>h</kbd> Home</span>
      <span className="kbd-chord-option"><kbd>r</kbd> Resume</span>
      <span className="kbd-chord-option"><kbd>k</kbd> Keys</span>
      <span className="kbd-chord-option"><kbd>,</kbd> Settings</span>
    </div>
  );
};
