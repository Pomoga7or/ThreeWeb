import React from 'react';
import { useGameStore } from '../store/useGameStore';
import { soundEngine } from '../utils/soundEngine';

const LABELS = {
  ru: {
    header: 'SETTINGS.EXE — НАСТРОЙКИ',
    language: 'ЯЗЫК / LANGUAGE',
    graphics: 'КАЧЕСТВО ГРАФИКИ',
    low: 'НИЗКОЕ (PS1)',
    high: 'ВЫСОКОЕ',
    volume: 'ГРОМКОСТЬ',
    music: 'МУЗЫКА',
    on: 'ВКЛ',
    off: 'ВЫКЛ',
    crt: 'CRT ФИЛЬТР',
    close: 'ЗАКРЫТЬ',
  },
  en: {
    header: 'SETTINGS.EXE — SETTINGS',
    language: 'LANGUAGE',
    graphics: 'GRAPHICS QUALITY',
    low: 'LOW (PS1)',
    high: 'HIGH',
    volume: 'MASTER VOLUME',
    music: 'MUSIC',
    on: 'ON',
    off: 'OFF',
    crt: 'CRT FILTER',
    close: 'CLOSE',
  },
};

export function SettingsModal({ isOpen, onClose }) {
  const settings = useGameStore((state) => state.settings);
  const updateSettings = useGameStore((state) => state.updateSettings);

  if (!isOpen) return null;

  const lang = settings.language || 'ru';
  const t = LABELS[lang] || LABELS.ru;
  const masterVolume = Math.min(1, Math.max(0, Number(settings.masterVolume ?? 1)));
  const volumePercent = Math.round(masterVolume * 100);

  const playClick = () => {
    soundEngine.playUiClick?.();
  };

  const handleClose = () => {
    playClick();
    onClose();
  };

  const winBtnStyle = (active) => ({
    background: active ? 'var(--retro-title-start)' : 'var(--retro-surface-raised)',
    color: active ? 'var(--retro-indicator-on)' : 'var(--retro-text)',
    borderTop: active ? '2px solid var(--retro-bevel-dark)' : '2px solid var(--retro-bevel-light)',
    borderLeft: active ? '2px solid var(--retro-bevel-dark)' : '2px solid var(--retro-bevel-light)',
    borderRight: active ? '2px solid var(--retro-bevel-light)' : '2px solid var(--retro-bevel-dark)',
    borderBottom: active ? '2px solid var(--retro-bevel-light)' : '2px solid var(--retro-bevel-dark)',
    padding: '6px 12px',
    fontSize: 'clamp(0.7rem, 2.2vw, 0.8rem)',
    letterSpacing: '1px',
    fontWeight: active ? 'bold' : 'normal',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const rowStyle = {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px 14px',
    padding: '8px 10px',
    background: 'var(--retro-surface-sunken)',
    borderTop: '1px solid var(--retro-bevel-dark)',
    borderLeft: '1px solid var(--retro-bevel-dark)',
    borderRight: '1px solid var(--retro-border)',
    borderBottom: '1px solid var(--retro-border)',
  };

  const labelStyle = {
    fontSize: 'clamp(0.72rem, 2.3vw, 0.82rem)',
    letterSpacing: '1px',
    color: 'var(--retro-text)',
    flex: '1 1 150px',
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        background: 'rgba(0, 0, 0, 0.78)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(10px, 3vw, 24px)',
        overflowY: 'auto',
      }}
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.header}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(480px, 100%)',
          maxHeight: '92dvh',
          overflowY: 'auto',
          background: 'var(--retro-card-bg)',
          color: 'var(--retro-text)',
          borderTop: '2px solid var(--retro-bevel-light)',
          borderLeft: '2px solid var(--retro-bevel-light)',
          borderRight: '2px solid var(--retro-bevel-dark)',
          borderBottom: '2px solid var(--retro-bevel-dark)',
          boxShadow: '2px 2px 0px var(--retro-bg), 8px 8px 0px rgba(0, 0, 0, 0.88)',
          padding: '3px',
          fontFamily: 'var(--retro-font)',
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
            fontSize: 'clamp(0.7rem, 2.3vw, 0.82rem)',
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
              {t.header}
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={t.close}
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
        </div>

        <div
          style={{
            padding: 'clamp(12px, 3.5vw, 18px)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={rowStyle}>
            <span style={labelStyle}>{t.language}</span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  updateSettings({ language: 'ru' });
                }}
                style={winBtnStyle(lang === 'ru')}
              >
                RU
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  updateSettings({ language: 'en' });
                }}
                style={winBtnStyle(lang === 'en')}
              >
                EN
              </button>
            </div>
          </div>

          <div style={rowStyle}>
            <span style={labelStyle}>{t.graphics}</span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  updateSettings({ graphicsQuality: 'low' });
                }}
                style={winBtnStyle(settings.graphicsQuality === 'low')}
              >
                {t.low}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  updateSettings({ graphicsQuality: 'high' });
                }}
                style={winBtnStyle(settings.graphicsQuality === 'high')}
              >
                {t.high}
              </button>
            </div>
          </div>

          <div style={rowStyle}>
            <span style={labelStyle}>
              {t.volume}:{' '}
              <strong style={{ color: 'var(--retro-indicator-on)' }}>{volumePercent}%</strong>
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flex: '1 1 150px',
                justifyContent: 'flex-end',
                background: 'var(--retro-card-bg)',
                borderTop: '2px solid var(--retro-bevel-dark)',
                borderLeft: '2px solid var(--retro-bevel-dark)',
                borderRight: '2px solid var(--retro-bevel-light)',
                borderBottom: '2px solid var(--retro-bevel-light)',
                padding: '6px 8px',
              }}
            >
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={masterVolume}
                onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
                style={{
                  width: '100%',
                  minWidth: '90px',
                  accentColor: 'var(--retro-accent)',
                  cursor: 'pointer',
                  margin: 0,
                }}
              />
            </div>
          </div>

          <div style={rowStyle}>
            <span style={labelStyle}>{t.music}</span>
            <button
              type="button"
              onClick={() => {
                playClick();
                updateSettings({ musicMuted: !settings.musicMuted });
              }}
              style={winBtnStyle(!settings.musicMuted)}
            >
              {settings.musicMuted ? t.off : t.on}
            </button>
          </div>

          <div style={rowStyle}>
            <span style={labelStyle}>{t.crt}</span>
            <button
              type="button"
              onClick={() => {
                playClick();
                updateSettings({ crtEnabled: !settings.crtEnabled });
              }}
              style={winBtnStyle(settings.crtEnabled)}
            >
              {settings.crtEnabled ? t.on : t.off}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
            <button type="button" onClick={handleClose} style={winBtnStyle(true)}>
              {t.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}