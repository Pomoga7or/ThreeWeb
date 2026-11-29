import React from 'react';
import { soundEngine } from '../utils/soundEngine';

export function GameCard({
  isOpen,
  title,
  message,
  onConfirm,
  onClose,
  confirmText = 'OK',
  cancelText = 'CANCEL',
}) {
  if (!isOpen) return null;

  const playClick = () => {
    soundEngine.playUiClick?.();
  };

  const handleCancel = () => {
    playClick();
    if (onClose) onClose();
  };

  const handleConfirm = () => {
    playClick();
    if (onConfirm) {
      onConfirm();
    } else if (onClose) {
      onClose();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3100,
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(12px, 3.5vw, 24px)',
        pointerEvents: 'auto',
        fontFamily: 'var(--retro-font)',
        overflowY: 'auto',
      }}
      onClick={onClose ? handleCancel : undefined}
    >
      <style>{`
        @keyframes winCardPop {
          0% { transform: scale(0.96); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || 'System Message'}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: 'min(520px, 100%)',
          maxHeight: '90dvh',
          overflowY: 'auto',
          background: 'var(--retro-card-bg)',
          color: 'var(--retro-text)',
          borderTop: '2px solid var(--retro-bevel-light)',
          borderLeft: '2px solid var(--retro-bevel-light)',
          borderRight: '2px solid var(--retro-bevel-dark)',
          borderBottom: '2px solid var(--retro-bevel-dark)',
          boxShadow: '2px 2px 0px var(--retro-bg), 8px 8px 0px rgba(0, 0, 0, 0.88)',
          padding: '3px',
          animation: 'winCardPop 0.16s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        }}
      >
        <div
          style={{
            background: 'linear-gradient(90deg, var(--retro-title-start) 0%, var(--retro-title-end) 100%)',
            color: 'var(--retro-text)',
            padding: '5px 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            fontSize: 'clamp(0.75rem, 2.4vw, 0.88rem)',
            fontWeight: 'bold',
            letterSpacing: '1px',
            borderBottom: '1px solid var(--retro-bevel-dark)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
            <span
              style={{
                width: '8px',
                height: '8px',
                background: 'var(--retro-indicator-on)',
                border: '1px solid var(--retro-bg)',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {title || 'SYSTEM.EXE'}
            </span>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={handleCancel}
              aria-label={cancelText}
              style={{
                width: '18px',
                height: '18px',
                padding: 0,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--retro-surface-raised)',
                color: 'var(--retro-text)',
                borderTop: '1px solid var(--retro-bevel-light)',
                borderLeft: '1px solid var(--retro-bevel-light)',
                borderRight: '1px solid var(--retro-bevel-dark)',
                borderBottom: '1px solid var(--retro-bevel-dark)',
                fontSize: '0.7rem',
                fontWeight: 'bold',
                lineHeight: 1,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              ✕
            </button>
          )}
        </div>

        <div
          style={{
            padding: 'clamp(14px, 4vw, 24px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'clamp(14px, 3.5vw, 22px)',
          }}
        >
          <div
            style={{
              background: 'var(--retro-surface-sunken)',
              color: 'var(--retro-text-muted)',
              borderTop: '2px solid var(--retro-bevel-dark)',
              borderLeft: '2px solid var(--retro-bevel-dark)',
              borderRight: '2px solid var(--retro-bevel-light)',
              borderBottom: '2px solid var(--retro-bevel-light)',
              padding: 'clamp(12px, 3vw, 18px)',
              fontSize: 'clamp(0.85rem, 2.5vw, 1.02rem)',
              letterSpacing: '0.8px',
              lineHeight: 1.55,
              wordBreak: 'break-word',
            }}
          >
            {message}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              justifyContent: 'flex-end',
            }}
          >
            {onClose && (
              <button
                type="button"
                onClick={handleCancel}
                style={{
                  background: 'var(--retro-surface-raised)',
                  color: 'var(--retro-text)',
                  borderTop: '2px solid var(--retro-bevel-light)',
                  borderLeft: '2px solid var(--retro-bevel-light)',
                  borderRight: '2px solid var(--retro-bevel-dark)',
                  borderBottom: '2px solid var(--retro-bevel-dark)',
                  padding: '8px 18px',
                  fontSize: 'clamp(0.74rem, 2.3vw, 0.86rem)',
                  letterSpacing: '1.2px',
                  cursor: 'pointer',
                }}
              >
                {cancelText}
              </button>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              style={{
                background: 'var(--retro-title-start)',
                color: 'var(--retro-indicator-on)',
                borderTop: '2px solid var(--retro-accent-bright)',
                borderLeft: '2px solid var(--retro-accent-bright)',
                borderRight: '2px solid var(--retro-bevel-dark)',
                borderBottom: '2px solid var(--retro-bevel-dark)',
                padding: '8px 22px',
                fontSize: 'clamp(0.74rem, 2.3vw, 0.86rem)',
                letterSpacing: '1.2px',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}