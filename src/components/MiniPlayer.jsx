import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MUSIC_PLAYLIST, MUSIC_VOLUME, PLAYER_ENABLED } from '../data/musicConfig';
import { useGameStore } from '../store/useGameStore';

const DIALOGUE_DUCK_FACTOR = 0.38;

function useIsMobilePlayer() {
  const check = () => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    return Boolean(coarse || window.innerWidth < 640);
  };

  const [isMobile, setIsMobile] = useState(check);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsMobile(check());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return isMobile;
}

export function MiniPlayer({ isDialogueOpen = false }) {
  const isPlayingGame = useGameStore((state) => state.isPlaying);
  const masterVolume = useGameStore((state) => state.settings.masterVolume);
  const musicMuted = useGameStore((state) => state.settings.musicMuted);

  const isMobile = useIsMobilePlayer();
  const [mobileOpen, setMobileOpen] = useState(false);

  const audioRef = useRef(null);
  const userPausedRef = useRef(false);
  const prevIsPlayingRef = useRef(isPlayingGame);

  const [trackIndex, setTrackIndex] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [minimized, setMinimized] = useState(false);

  const currentTrack = MUSIC_PLAYLIST[trackIndex] || MUSIC_PLAYLIST[0];

  const computeMusicVolume = useCallback(() => {
    if (musicMuted) return 0;
    const master = Math.min(1, Math.max(0, Number(masterVolume) ?? 1));
    const musicBase = Math.min(1, Math.max(0, Number(MUSIC_VOLUME) ?? 0.25));
    let vol = master * musicBase;
    if (isDialogueOpen) {
      vol *= DIALOGUE_DUCK_FACTOR;
    }
    return Math.min(1, Math.max(0, vol));
  }, [musicMuted, masterVolume, isDialogueOpen]);

  const applyVolume = useCallback(
    (audioEl) => {
      const el = audioEl || audioRef.current;
      if (!el) return;
      const target = computeMusicVolume();
      el.muted = target === 0;
      el.volume = target;
    },
    [computeMusicVolume]
  );

  const tryPlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !PLAYER_ENABLED || userPausedRef.current) return false;
    applyVolume(audio);
    try {
      await audio.play();
      applyVolume(audio);
      setIsAudioPlaying(true);
      return true;
    } catch {
      setIsAudioPlaying(false);
      return false;
    }
  }, [applyVolume]);

  useEffect(() => {
    applyVolume();
  }, [applyVolume]);

  useEffect(() => {
    if (!PLAYER_ENABLED) return;

    tryPlay();

    const unlockOnGesture = () => {
      if (!userPausedRef.current) {
        tryPlay().then((ok) => {
          if (ok) {
            window.removeEventListener('pointerdown', unlockOnGesture);
            window.removeEventListener('keydown', unlockOnGesture);
          }
        });
      }
    };

    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, [tryPlay]);

  useEffect(() => {
    const wasPlaying = prevIsPlayingRef.current;
    prevIsPlayingRef.current = isPlayingGame;
    if (!wasPlaying && isPlayingGame && !userPausedRef.current) {
      tryPlay();
    }
  }, [isPlayingGame, tryPlay]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !PLAYER_ENABLED) return;

    setProgress(0);
    applyVolume(audio);
    audio.load();

    if (isAudioPlaying && !userPausedRef.current) {
      tryPlay();
    }
  }, [trackIndex, currentTrack.src]);

  if (!PLAYER_ENABLED) return null;

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isAudioPlaying) {
      userPausedRef.current = true;
      audio.pause();
      setIsAudioPlaying(false);
    } else {
      userPausedRef.current = false;
      tryPlay();
    }
  };

  const handlePrev = () => {
    userPausedRef.current = false;
    setIsAudioPlaying(true);
    setTrackIndex((prev) => (prev - 1 + MUSIC_PLAYLIST.length) % MUSIC_PLAYLIST.length);
  };

  const handleNext = () => {
    userPausedRef.current = false;
    setIsAudioPlaying(true);
    setTrackIndex((prev) => (prev + 1) % MUSIC_PLAYLIST.length);
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !audio.duration || Number.isNaN(audio.duration)) return;
    setProgress((audio.currentTime / audio.duration) * 100);
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration || Number.isNaN(audio.duration)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    setProgress(ratio * 100);
  };

  const trackCounter = `${String(trackIndex + 1).padStart(2, '0')}/${String(
    MUSIC_PLAYLIST.length
  ).padStart(2, '0')}`;

  const audioElement = (
    <audio
      ref={audioRef}
      src={currentTrack.src}
      onLoadedMetadata={(e) => applyVolume(e.currentTarget)}
      onCanPlay={(e) => applyVolume(e.currentTarget)}
      onPlay={(e) => {
        applyVolume(e.currentTarget);
        setIsAudioPlaying(true);
      }}
      onPause={() => setIsAudioPlaying(false)}
      onTimeUpdate={handleTimeUpdate}
      onEnded={handleNext}
      preload="auto"
    />
  );

  if (isMobile && !mobileOpen) {
    return (
      <>
        {audioElement}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open Audio Player"
          title="BADGER_AMP.EXE"
          style={{
            position: 'fixed',
            bottom: '14px',
            right: '14px',
            zIndex: 10000,
            width: '44px',
            height: '44px',
            background: 'var(--retro-card-bg)',
            color:
              isAudioPlaying && !musicMuted
                ? 'var(--retro-indicator-on)'
                : 'var(--retro-text)',
            borderTop: '2px solid var(--retro-bevel-light)',
            borderLeft: '2px solid var(--retro-bevel-light)',
            borderRight: '2px solid var(--retro-bevel-dark)',
            borderBottom: '2px solid var(--retro-bevel-dark)',
            boxShadow: '4px 4px 0px rgba(0, 0, 0, 0.85)',
            fontFamily: 'var(--retro-font)',
            fontSize: '1.1rem',
            fontWeight: 'bold',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            pointerEvents: 'auto',
          }}
        >
          ♪
        </button>
      </>
    );
  }

  return (
    <div
      role="region"
      aria-label="Dark Retro Audio Player"
      style={{
        position: 'fixed',
        bottom: 'clamp(10px, 2vh, 18px)',
        right: 'clamp(10px, 2vw, 20px)',
        zIndex: 10000,
        width: 'min(340px, calc(100vw - 20px))',
        background: 'var(--retro-card-bg)',
        color: 'var(--retro-text)',
        borderTop: '2px solid var(--retro-bevel-light)',
        borderLeft: '2px solid var(--retro-bevel-light)',
        borderRight: '2px solid var(--retro-bevel-dark)',
        borderBottom: '2px solid var(--retro-bevel-dark)',
        boxShadow: '2px 2px 0px var(--retro-bg), 7px 7px 0px rgba(0, 0, 0, 0.85)',
        padding: '3px',
        fontFamily: 'var(--retro-font)',
        pointerEvents: 'auto',
        userSelect: 'none',
      }}
    >
      {audioElement}

      <div
        style={{
          background: 'linear-gradient(90deg, var(--retro-title-start) 0%, var(--retro-title-end) 100%)',
          color: 'var(--retro-text)',
          padding: '4px 7px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: 'clamp(0.68rem, 2vw, 0.76rem)',
          fontWeight: 'bold',
          letterSpacing: '0.8px',
          borderBottom: '1px solid var(--retro-bevel-dark)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              background:
                isAudioPlaying && !musicMuted
                  ? 'var(--retro-indicator-on)'
                  : 'var(--retro-indicator-off)',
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
            BADGER_AMP.EXE
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
          <span style={{ fontSize: '0.68rem', color: 'var(--retro-text-muted)' }}>
            {trackCounter}
          </span>
          <button
            type="button"
            onClick={() => {
              if (isMobile) {
                setMobileOpen(false);
              } else {
                setMinimized((m) => !m);
              }
            }}
            title={isMobile ? 'Collapse' : minimized ? 'Expand' : 'Minimize'}
            style={darkTitleBtnStyle}
          >
            {isMobile ? '×' : minimized ? '□' : '_'}
          </button>
        </div>
      </div>

      {!minimized && (
        <div style={{ padding: '7px 6px 5px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div
            style={{
              background: 'var(--retro-surface-sunken)',
              color:
                isAudioPlaying && !musicMuted
                  ? 'var(--retro-indicator-on)'
                  : 'var(--retro-text-muted)',
              borderTop: '2px solid var(--retro-bevel-dark)',
              borderLeft: '2px solid var(--retro-bevel-dark)',
              borderRight: '2px solid var(--retro-bevel-light)',
              borderBottom: '2px solid var(--retro-bevel-light)',
              padding: '6px 8px',
              fontSize: 'clamp(0.7rem, 2.2vw, 0.78rem)',
              letterSpacing: '0.5px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span
              title={currentTrack.title}
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {isAudioPlaying && !musicMuted ? '► ' : '■ '}
              {currentTrack.title}
            </span>
            <span style={{ fontSize: '0.68rem', color: 'var(--retro-text-muted)', flexShrink: 0 }}>
              {musicMuted ? 'MUTE' : `${Math.round(computeMusicVolume() * 1000) / 10}%`}
            </span>
          </div>

          <div
            onClick={handleSeek}
            title="Seek"
            style={{
              height: '12px',
              width: '100%',
              background: 'var(--retro-surface-raised)',
              borderTop: '2px solid var(--retro-bevel-dark)',
              borderLeft: '2px solid var(--retro-bevel-dark)',
              borderRight: '2px solid var(--retro-bevel-light)',
              borderBottom: '2px solid var(--retro-bevel-light)',
              cursor: 'pointer',
              position: 'relative',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progress}%`,
                background: musicMuted ? 'var(--retro-border)' : 'var(--retro-accent)',
                transition: 'width 0.12s linear',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button type="button" onClick={handlePrev} style={darkBtnStyle} title="Prev">
              |&lt;&lt;
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              style={{
                ...darkBtnStyle,
                flex: 1,
                fontWeight: 'bold',
                background: isAudioPlaying
                  ? 'var(--retro-title-start)'
                  : 'var(--retro-surface-raised)',
                borderColor: isAudioPlaying ? 'var(--retro-indicator-on)' : undefined,
                color: isAudioPlaying ? 'var(--retro-indicator-on)' : 'var(--retro-text)',
              }}
              title={isAudioPlaying ? 'Pause' : 'Play'}
            >
              {isAudioPlaying ? '❚❚ PAUSE' : '▶ PLAY'}
            </button>
            <button type="button" onClick={handleNext} style={darkBtnStyle} title="Next">
              &gt;&gt;|
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const darkTitleBtnStyle = {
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
  fontSize: '0.68rem',
  fontWeight: 'bold',
  lineHeight: 1,
  cursor: 'pointer',
};

const darkBtnStyle = {
  background: 'var(--retro-surface-raised)',
  color: 'var(--retro-text)',
  borderTop: '2px solid var(--retro-bevel-light)',
  borderLeft: '2px solid var(--retro-bevel-light)',
  borderRight: '2px solid var(--retro-bevel-dark)',
  borderBottom: '2px solid var(--retro-bevel-dark)',
  padding: '5px 10px',
  fontSize: 'clamp(0.68rem, 2vw, 0.76rem)',
  letterSpacing: '0.6px',
  cursor: 'pointer',
};