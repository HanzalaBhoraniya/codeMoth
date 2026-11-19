import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from './Icons';
import { playUiClick } from '../../utils/audio';

export const SupportModal = () => {
  const { isSupportModalOpen, setIsSupportModalOpen, showToast } = useCourse();
  const [copied, setCopied] = useState(false);

  // Close on Escape key
  useEffect(() => {
    if (!isSupportModalOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsSupportModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSupportModalOpen, setIsSupportModalOpen]);

  if (!isSupportModalOpen) return null;

  const rawUpiId = 'sohailbhoraniya98-3@okicici';
  const upiPayUrl = `upi://pay?pa=${rawUpiId}&pn=latens0x&cu=INR`;

  const handleCopyUpi = async () => {
    playUiClick();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(rawUpiId);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = rawUpiId;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      showToast('UPI ID copied to clipboard');
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      showToast('Failed to copy UPI ID');
    }
  };

  const handleClose = () => {
    playUiClick();
    setIsSupportModalOpen(false);
  };

  return (
    <div
      className="support-modal-backdrop"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
    >
      <div
        className="support-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          className="support-modal-close-btn"
          onClick={handleClose}
          aria-label="Close modal"
        >
          <Icon name="close" size={16} />
        </button>

        {/* Modal Header */}
        <div className="support-modal-header">
          <div className="support-modal-icon-badge">
            <Icon name="donate" size={20} />
          </div>
          <h2 id="support-modal-title" className="support-modal-title">
            Support <span className="author-handle">@latens0x</span>
          </h2>
          <p className="support-modal-desc">
            If this platform helped you learn or prepare for interviews, you can support hosting &amp; maintenance via UPI.
          </p>
        </div>

        {/* Crisp White QR Container */}
        <div className="support-qr-box">
          <QRCodeSVG
            value={upiPayUrl}
            size={180}
            bgColor="#FFFFFF"
            fgColor="#09090B"
            level="M"
            includeMargin={true}
          />
          <div className="support-qr-scan-badge">
            <span>Scan with PhonePe, GPay, Paytm, or BHIM</span>
          </div>
        </div>

        {/* Actions Group */}
        <div className="support-actions-group">
          <button
            type="button"
            className="btn-copy-upi"
            onClick={handleCopyUpi}
          >
            <Icon name={copied ? 'check' : 'copy'} size={15} />
            <span>{copied ? 'Copied to Clipboard!' : 'Copy UPI ID'}</span>
          </button>

          <a
            href={upiPayUrl}
            className="btn-open-upi-app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="external-link" size={15} />
            <span>Open in UPI App</span>
          </a>
        </div>

        {/* Subtle Community Link */}
        <div className="support-modal-footer">
          <a
            href="https://t.me/timepass37"
            target="_blank"
            rel="noopener noreferrer"
            className="support-community-link"
          >
            <Icon name="telegram" size={14} />
            <span>Join t.me/timepass37</span>
          </a>
        </div>
      </div>
    </div>
  );
};
