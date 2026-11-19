import React from 'react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from './Icons';
import { playUiClick } from '../../utils/audio';

export const Toast = () => {
  const { toasts, dismissToast, toastMessage } = useCourse();

  // If no new stackable toasts but legacy toastMessage exists
  const activeToasts = (toasts && toasts.length > 0)
    ? toasts
    : toastMessage
      ? [{ id: 'legacy', message: toastMessage, duration: 3000 }]
      : [];

  if (activeToasts.length === 0) return null;

  return (
    <div className="toast-float-container stackable-toast-root">
      {activeToasts.map((t) => {
        const hasAction = Boolean(t.action && t.action.text && t.action.onClick);

        return (
          <div
            key={t.id}
            className="toast-content-card stackable-toast-card"
          >
            <div className="toast-body-row">
              <Icon name="sparkles" size={15} className="text-amber toast-sparkle-icon" />
              <span className="toast-text">{t.message}</span>

              {hasAction && (
                <button
                  type="button"
                  className="btn-toast-action"
                  onClick={() => {
                    playUiClick();
                    t.action.onClick();
                    dismissToast(t.id);
                  }}
                >
                  {t.action.text}
                </button>
              )}

              <button
                type="button"
                className="btn-toast-dismiss"
                onClick={() => dismissToast(t.id)}
                title="Dismiss"
              >
                <Icon name="x" size={12} />
              </button>
            </div>

            {/* SUBTLE COUNTDOWN PROGRESS BAR */}
            <div className="toast-countdown-track">
              <div
                className="toast-countdown-bar"
                style={{ animationDuration: `${t.duration || 3500}ms` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
