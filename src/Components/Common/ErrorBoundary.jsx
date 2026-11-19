import React from 'react';
import { Icon } from './Icons';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.href = '/';
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-screen" style={{
          minHeight: '70vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px',
          textAlign: 'center',
          color: 'var(--text-main)',
          zIndex: 9999
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-hover)',
            borderRadius: '16px',
            padding: '36px 40px',
            maxWidth: '560px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.8), 0 0 30px var(--accent-glow)'
          }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'rgba(244, 63, 94, 0.15)',
              border: '1px solid rgba(244, 63, 94, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 20px',
              color: 'var(--accent-rose, #f43f5e)'
            }}>
              <Icon name="x" size={28} />
            </div>

            <h2 style={{
              fontSize: '22px',
              fontWeight: 700,
              fontFamily: 'var(--font-sans)',
              marginBottom: '10px',
              letterSpacing: '-0.02em'
            }}>
              Component Encountered an Anomaly
            </h2>

            <p style={{
              color: 'var(--text-secondary)',
              fontSize: '14px',
              lineHeight: 1.6,
              marginBottom: '24px'
            }}>
              {this.state.error?.message || 'An unexpected rendering error occurred. The system protected the rest of the application.'}
            </p>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={this.handleReset}
                style={{
                  background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
                  color: '#020617',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '10px 22px',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <Icon name="rotate-ccw" size={15} />
                Return to All Batches
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
