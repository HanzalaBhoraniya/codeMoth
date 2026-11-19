import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useCourse } from '../../context/CourseContext';
import { MediaPlayer } from './MediaPlayer';
import { CodePlayground } from '../DevTools/CodePlayground';
import { Icon } from '../Common/Icons';
import { playUiClick, playSuccessChime } from '../../utils/audio';

export const PlayerSplitView = () => {
  const {
    splitView,
    setSplitView,
    flatLessons,
    currentFlatIndex,
    currentCourse,
    progressData,
    toggleLessonComplete,
    showToast
  } = useCourse();

  const [isFullCode, setIsFullCode] = useState(false);
  const [splitRatio, setSplitRatio] = useState(() => {
    const saved = localStorage.getItem('unlocked_split_ratio');
    return saved ? Math.min(Math.max(parseFloat(saved), 20), 80) : 50;
  });
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef(null);
  const lesson = flatLessons[currentFlatIndex] || null;

  const isPdf = lesson?.type === 'pdf' || (lesson?.url && (lesson.url.toLowerCase().includes('.pdf') || lesson.url.includes('/unlock/file') || lesson.url.includes('drive.google.com')));
  const isCompleted = lesson && progressData[currentCourse?.id]?.completedLessons?.includes(lesson.num);

  const handleModeChange = (mode) => {
    playUiClick();
    setSplitView(mode);
    if (mode !== 'split-code') {
      setIsFullCode(false);
    }
  };

  // Drag-to-resize split divider
  const handleMouseDownDivider = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleMouseMove = useCallback((e) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    let pct = ((e.clientX - rect.left) / rect.width) * 100;

    // Magnetic snapping
    if (Math.abs(pct - 50) < 3.5) {
      pct = 50; // Magnetic 50/50 center snap
    } else if (pct < 24) {
      pct = 20; // Magnetic left collapse snap
    } else if (pct > 76) {
      pct = 80; // Magnetic right collapse snap
    }

    const clamped = Math.min(Math.max(pct, 20), 80);
    setSplitRatio(clamped);
    localStorage.setItem('unlocked_split_ratio', clamped.toFixed(1));
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    if (isDragging) {
      setIsDragging(false);
    }
  }, [isDragging]);

  const handleResetSplit = () => {
    playUiClick();
    setSplitRatio(50);
    localStorage.setItem('unlocked_split_ratio', '50');
    if (showToast) showToast('Divider reset to 50/50 split');
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'col-resize';
      document.body.classList.add('resizing-divider');
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      document.body.classList.remove('resizing-divider');
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      document.body.classList.remove('resizing-divider');
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const isDualPane = splitView === 'split-code';

  return (
    <div className="player-stage-section">
      {/* DUAL PANE LAYOUT CONTAINER WITH DRAGGABLE DIVIDER */}
      <div
        ref={containerRef}
        className={`player-layout-container ${splitView} ${isFullCode ? 'code-fullscreen' : ''} ${isDragging ? 'dragging' : ''}`}
        style={isDualPane && !isFullCode ? { gridTemplateColumns: `${splitRatio}% 14px calc(${100 - splitRatio}% - 14px)` } : {}}
      >
        {/* LEFT / PRIMARY PANE: VIDEO OR PDF */}
        {!isFullCode && (
          <div className="primary-stream-pane">
            {isPdf ? (
              <div className="pdf-embed-card">
                {/* CUSTOM NATIVE PDF TOOLBAR WRAPPER */}
                <div className="pdf-toolbar">
                  <div className="pdf-info">
                    <span className="pdf-type-badge">PDF DOCUMENT</span>
                    <span className="pdf-title-text" title={lesson?.title}>{lesson?.title}</span>
                  </div>
                  <div className="pdf-btns">
                    {/* Mark as Read / Completed toggle */}
                    <button
                      type="button"
                      className={`btn-pdf-mark-read ${isCompleted ? 'completed' : ''}`}
                      onClick={() => {
                        if (lesson) toggleLessonComplete(lesson.num);
                      }}
                      title={isCompleted ? 'Mark document as unread' : 'Mark document as read/completed'}
                    >
                      <Icon name={isCompleted ? 'check-circle' : 'check'} size={13} />
                      <span>{isCompleted ? 'Read' : 'Mark as Read'}</span>
                    </button>

                    {/* Side-by-Side with Code toggle */}
                    <button
                      type="button"
                      className={`btn-pdf-toggle-code ${splitView === 'split-code' ? 'active' : ''}`}
                      onClick={() => handleModeChange(splitView === 'split-code' ? 'video-only' : 'split-code')}
                      title="Open Code Playground side-by-side with this document"
                    >
                      <Icon name="code" size={13} />
                      <span>{splitView === 'split-code' ? 'Close Code' : 'Code Side-by-Side'}</span>
                    </button>

                    {/* Open in New Tab / Fullscreen */}
                    <a
                      href={lesson.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-pdf-external"
                      title="Open document in a dedicated new tab"
                    >
                      <Icon name="external-link" size={13} />
                      <span>Open in New Tab</span>
                    </a>
                  </div>
                </div>

                <iframe
                  title="Course PDF Document"
                  src={lesson.url}
                  className="pdf-viewport-frame"
                />
              </div>
            ) : (
              <MediaPlayer />
            )}
          </div>
        )}

        {/* TACTILE DRAGGABLE VERTICAL DIVIDER */}
        {isDualPane && !isFullCode && (
          <div
            className={`tactile-split-divider ${isDragging ? 'is-dragging' : ''}`}
            onMouseDown={handleMouseDownDivider}
            onDoubleClick={handleResetSplit}
            title="Drag to resize panes • Double-click to snap 50/50"
          >
            <div className="divider-grip-pill">
              <span className="divider-dot" />
              <span className="divider-dot" />
              <span className="divider-dot" />
            </div>
          </div>
        )}

        {/* RIGHT / SECONDARY PANE: CODE IDE */}
        {splitView === 'split-code' && (
          <div className="secondary-dock-pane">
            <CodePlayground isFullScreen={isFullCode} onToggleFullScreen={() => setIsFullCode(prev => !prev)} />
          </div>
        )}
      </div>

      {/* FLOATING CORNER PICTURE-IN-PICTURE (PiP) MINI-PLAYER */}
      {isFullCode && !isPdf && (
        <div className="floating-pip-dock">
          <div className="pip-header">
            <div className="pip-title-row">
              <span className="pip-pulse-dot" />
              <span className="pip-title-text" title={lesson?.title}>
                {lesson ? `${String(lesson.num).padStart(2, '0')}. ${lesson.title}` : 'Live Lecture'}
              </span>
            </div>
            <div className="pip-actions-row">
              <button
                className="btn-pip-expand"
                onClick={() => {
                  playUiClick();
                  setIsFullCode(false);
                }}
                title="Restore side-by-side video view"
              >
                <Icon name="minimize" size={12} />
              </button>
            </div>
          </div>
          <div className="pip-video-container">
            <MediaPlayer />
          </div>
        </div>
      )}
    </div>
  );
};
