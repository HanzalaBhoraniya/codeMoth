import React, { useState, useEffect } from 'react';
import { useCourse } from '../../context/CourseContext';
import { MediaPlayer } from './MediaPlayer';
import { Icon } from '../Common/Icons';

export const PlayerSplitView = () => {
  const {
    flatLessons,
    currentFlatIndex,
    currentCourse,
    progressData,
    toggleLessonComplete
  } = useCourse();

  const lesson = flatLessons[currentFlatIndex] || null;
  const [pdfError, setPdfError] = useState(false);
  const [pdfKey, setPdfKey] = useState(0);

  useEffect(() => {
    setPdfError(false);
    setPdfKey(0);
  }, [lesson?.url]);

  const isPdf = lesson?.type === 'pdf' || (lesson?.url && (lesson.url.toLowerCase().includes('.pdf') || lesson.url.includes('/unlock/file') || lesson.url.includes('drive.google.com')));
  const isCompleted = lesson && progressData[currentCourse?.id]?.completedLessons?.includes(lesson.num);

  return (
    <div className="player-stage-section">
      <div className="player-layout-container video-only">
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

              {pdfError ? (
                <div className="pdf-fallback-card">
                  <div className="pdf-fallback-icon">
                    <Icon name="alert-triangle" size={28} />
                  </div>
                  <h3 className="pdf-fallback-title">Preview unavailable</h3>
                  <p className="pdf-fallback-desc">
                    This document could not be displayed inside the embedded viewer. Open it directly in a new tab or retry loading.
                  </p>
                  <div className="pdf-fallback-actions">
                    <button
                      type="button"
                      className="btn-pdf-retry"
                      onClick={() => {
                        setPdfError(false);
                        setPdfKey(k => k + 1);
                      }}
                    >
                      <Icon name="rotate-cw" size={14} />
                      <span>Retry Preview</span>
                    </button>
                    <a
                      href={lesson.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-pdf-fallback-open"
                    >
                      <Icon name="external-link" size={14} />
                      <span>Open Document</span>
                    </a>
                  </div>
                </div>
              ) : (
                <>
                  <iframe
                    key={pdfKey}
                    title="Course PDF Document"
                    src={lesson.url}
                    className="pdf-viewport-frame"
                    onError={() => setPdfError(true)}
                  />
                  <div className="pdf-viewer-footer-hint">
                    <span>Having trouble viewing this PDF?</span>
                    <button
                      type="button"
                      className="pdf-hint-btn"
                      onClick={() => setPdfError(true)}
                    >
                      Show fallback
                    </button>
                    <span className="pdf-hint-sep">&bull;</span>
                    <a href={lesson.url} target="_blank" rel="noreferrer" className="pdf-hint-link">
                      Open directly
                    </a>
                  </div>
                </>
              )}
            </div>
          ) : (
            <MediaPlayer />
          )}
        </div>
      </div>
    </div>
  );
};
