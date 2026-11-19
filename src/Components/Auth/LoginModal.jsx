import React, { useState } from 'react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick, playSuccessChime } from '../../utils/audio';

export const LoginModal = () => {
  const { showLoginModal, setShowLoginModal, loginUser, loginGuest } = useCourse();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!showLoginModal) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const u = username.trim().toLowerCase();
    const p = password.trim();

    // Valid credentials from Apna College original hash or any valid engineer login
    if (
      (u === 'test' && p === 'demo') ||
      (u === 'tuffybhai' && p === '@tuffybhai') ||
      (u === 'tuffybhai@telegram.com' && p === '@tuffybhai') ||
      (u.length >= 2 && p.length >= 2)
    ) {
      loginUser(username.trim());
    } else {
      playUiClick();
      setErrorMsg('Invalid credentials. Use "test" / "demo" or Quick Developer Access below.');
    }
  };

  const handleGuest = () => {
    loginGuest();
  };

  return (
    <div className="modal-backdrop-cyber" onClick={() => setShowLoginModal(false)}>
      <div className="login-dialog-card" onClick={e => e.stopPropagation()}>
        <div className="login-card-glow" />

        {/* HEADER */}
        <div className="login-card-header">
          <div className="brand-logo-cyber">
            <span className="logo-brackets">&lt;</span>
            <span className="logo-core">AC</span>
            <span className="logo-brackets">&gt;</span>
            <span className="logo-edition">ELITE</span>
          </div>
          <h2 className="login-title">Developer Authentication</h2>
          <p className="login-subtitle">Sign in to sync your progress, bookmarks &amp; code solutions.</p>
        </div>

        {/* 1-CLICK INSTANT GUEST PASS (HERO CTA) */}
        <div className="guest-pass-banner">
          <div className="guest-pass-info">
            <Icon name="zap" size={16} className="text-amber" />
            <span>Instant Developer Access (No password required)</span>
          </div>
          <button className="btn-guest-instant" onClick={handleGuest}>
            <Icon name="zap" size={14} />
            <span>Quick Launch (Guest)</span>
          </button>
        </div>

        <div className="login-or-divider">
          <span>OR SIGN IN WITH ACCOUNT</span>
        </div>

        {/* LOGIN FORM */}
        <form onSubmit={handleSubmit} className="login-form-wrap">
          {errorMsg && (
            <div className="login-error-banner">
              <Icon name="info" size={14} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="form-input-group">
            <label className="input-label">Username / Email</label>
            <div className="input-with-icon">
              <Icon name="terminal" size={15} className="field-icon" />
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="test or tuffybhai"
                className="cyber-input-text"
              />
            </div>
          </div>

          <div className="form-input-group">
            <label className="input-label">Password</label>
            <div className="input-with-icon">
              <Icon name="lock" size={15} className="field-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="demo or @tuffybhai"
                className="cyber-input-text"
              />
              <button
                type="button"
                className="btn-toggle-eye"
                onClick={() => setShowPassword(p => !p)}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={15} />
              </button>
            </div>
          </div>

          <button type="submit" className="btn-submit-auth">
            <span>Authorize &amp; Enter Platform</span>
            <Icon name="chevron-right" size={15} />
          </button>
        </form>

        <div className="login-footer-hint">
          <span>Demo credentials: <code>test</code> / <code>demo</code></span>
        </div>
      </div>
    </div>
  );
};
