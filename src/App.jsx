import React, { useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { MainMenu } from './components/MainMenu';
import { GameCard } from './components/GameCard';
import { SettingsModal } from './components/SettingsModal';
import { RetroLoader } from './components/RetroLoader';
import { Scene } from './canvas/Scene';
import { useGameStore } from './store/useGameStore';
import { INTERACTABLES, UI_TEXT } from './data/interactables';
import { CharacterDialogue } from './components/CharacterDialogue';
import { MiniPlayer } from './components/MiniPlayer';
import { PLAYER_ENABLED } from './data/soundConfig';
import { soundEngine } from './utils/soundEngine';
import './App.css';

const ARCADE_KEY_MAP = {
  ArrowUp: 'up',
  w: 'up',
  W: 'up',
  ArrowDown: 'down',
  s: 'down',
  S: 'down',
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
};

const DPAD_BUTTONS = [
  { label: '▲', event: 'up', modifier: 'arcade-dpad-btn--up' },
  { label: '◀', event: 'left', modifier: 'arcade-dpad-btn--left' },
  { label: '▼', event: 'down', modifier: 'arcade-dpad-btn--down' },
  { label: '▶', event: 'right', modifier: 'arcade-dpad-btn--right' },
];

export function App() {
  const isPlaying = useGameStore((state) => state.isPlaying);
  const setIsPlaying = useGameStore((state) => state.setIsPlaying);
  const setCharacterAnimation = useGameStore((state) => state.setCharacterAnimation);
  const settings = useGameStore((state) => state.settings);

  const activeInteractable = useGameStore((state) => state.activeInteractable);
  const setActiveInteractable = useGameStore((state) => state.setActiveInteractable);

  const debugOrbit = useGameStore((state) => state.debugOrbit);
  const setDebugOrbit = useGameStore((state) => state.setDebugOrbit);

  const isSceneLoaded = useGameStore((state) => state.isSceneLoaded);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const lang = settings.language || 'ru';
  const t = UI_TEXT[lang] || UI_TEXT.ru;

  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
    confirmText: 'OK',
    cancelText: null,
  });

  const handleSelectInteractable = (item) => {
    setActiveInteractable(item.id);
    if (item.characterAnim) {
      setCharacterAnimation(item.characterAnim);
    }
  };

  const handleResetOverview = () => {
    setActiveInteractable(null);
    setCharacterAnimation('Sitting');
  };

  const handleBackToAbout = () => {
    if (!activeInteractable) return;

    if (activeInteractable === 'about') {
      handleResetOverview();
      return;
    }

    const aboutItem = INTERACTABLES.find((item) => item.id === 'about');
    setActiveInteractable('about');
    if (aboutItem?.characterAnim) {
      setCharacterAnimation(aboutItem.characterAnim);
    }
  };

  const handleStart = () => {
    setIsPlaying(true);
    setCharacterAnimation('Sitting');
  };

  const handleSettings = () => {
    setIsSettingsOpen(true);
  };

  const handleExit = () => {
    setModalConfig({
      isOpen: true,
      title: t.exitTitle,
      message: t.exitMessage,
      onConfirm: () => {
        window.location.href = 'https://www.google.com';
      },
      confirmText: t.yes,
      cancelText: t.no,
      onClose: () => setModalConfig((prev) => ({ ...prev, isOpen: false })),
    });
  };

  useEffect(() => {
    soundEngine.syncState({
      isPlaying,
      masterVolume: settings.masterVolume,
      musicMuted: settings.musicMuted,
      isDialogueOpen: isPlaying && activeInteractable === 'about',
    });
  }, [isPlaying, settings.masterVolume, settings.musicMuted, activeInteractable]);

  const canvasDpr = settings.graphicsQuality === 'low' ? [0.75, 0.75] : [1, 1];

  useEffect(() => {
    if (!isPlaying || activeInteractable !== 'minigame') return;

    const pressedKeys = new Set();

    const handleKeyDown = (e) => {
      const direction = ARCADE_KEY_MAP[e.key];

      if (direction) {
        e.preventDefault();

        if (!pressedKeys.has(e.key)) {
          pressedKeys.add(e.key);
          window.dispatchEvent(
            new CustomEvent('arcade:direction', {
              detail: { direction, pressed: true },
            })
          );
        }

        return;
      }

      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        window.dispatchEvent(new Event('arcade:fire'));
      }
    };

    const handleKeyUp = (e) => {
      const direction = ARCADE_KEY_MAP[e.key];
      if (!direction) return;

      e.preventDefault();
      pressedKeys.delete(e.key);

      window.dispatchEvent(
        new CustomEvent('arcade:direction', {
          detail: { direction, pressed: false },
        })
      );
    };

    const releaseAllKeys = () => {
      pressedKeys.forEach((key) => {
        const direction = ARCADE_KEY_MAP[key];

        window.dispatchEvent(
          new CustomEvent('arcade:direction', {
            detail: { direction, pressed: false },
          })
        );
      });

      pressedKeys.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseAllKeys);

    return () => {
      releaseAllKeys();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAllKeys);
    };
  }, [isPlaying, activeInteractable]);

  const showPlayer = PLAYER_ENABLED && isSceneLoaded;
  const isMinigameActive = isPlaying && activeInteractable === 'minigame';

  return (
    <div className="app-shell">
      <RetroLoader />

      <div className="app-top-left-bar">
        <button
          onClick={handleSettings}
          className={`app-btn ${isSettingsOpen ? 'app-btn--active' : ''}`}
        >
          {t.settings}
        </button>

        {isPlaying && (
          <div className="app-anim-controls">
            <button onClick={() => setCharacterAnimation('idle')}>Idle</button>
            <button onClick={() => setCharacterAnimation('Sitting')}>Sitting</button>
            <button onClick={() => setCharacterAnimation('SittingDisapproval')}>Disapproval</button>
          </div>
        )}
      </div>

      {!isPlaying && (
        <MainMenu
          onStart={handleStart}
          onSettings={handleSettings}
          onExit={handleExit}
        />
      )}

      {showPlayer && (
        <MiniPlayer isDialogueOpen={isPlaying && activeInteractable === 'about'} />
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <GameCard
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        onConfirm={modalConfig.onConfirm}
        onClose={modalConfig.onClose}
        confirmText={modalConfig.confirmText}
        cancelText={modalConfig.cancelText}
      />

      {isPlaying && (
        <div className="app-bottom-nav">
          {activeInteractable && (
            <button
              type="button"
              onClick={handleBackToAbout}
              className="app-btn app-btn--compact"
            >
              {lang === 'en' ? 'BACK' : 'НАЗАД'}
            </button>
          )}

          <button
            onClick={handleResetOverview}
            className={`app-btn app-btn--overview ${!activeInteractable ? 'app-btn--active' : ''}`}
          >
            {t.overview}
          </button>

          {INTERACTABLES.map((item) => {
            const isSelected = activeInteractable === item.id;
            const itemTitle = item.title?.[lang] || item.title?.ru || item.title;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectInteractable(item)}
                className={`app-btn ${isSelected ? 'app-btn--selected' : ''}`}
              >
                {item.step}. {itemTitle}
              </button>
            );
          })}
        </div>
      )}

      <div className="app-top-right-bar">
        <button
          onClick={() => setDebugOrbit(!debugOrbit)}
          className={`app-btn app-btn--orbit ${debugOrbit ? 'app-btn--selected' : ''}`}
        >
          {debugOrbit ? 'ORBIT: ON' : 'ORBIT: OFF'}
        </button>

        {debugOrbit && (
          <button
            onClick={() => window.dispatchEvent(new Event('debug:log-camera'))}
            className="app-btn app-btn--log"
          >
            LOG POS
          </button>
        )}
      </div>

      {settings.crtEnabled && <div className="crt-overlay" />}

      <CharacterDialogue
        isOpen={isPlaying && activeInteractable === 'about'}
        onClose={handleResetOverview}
        onSelectLocation={(targetId) => {
          const found = INTERACTABLES.find((entry) => entry.id === targetId);
          if (found) {
            handleSelectInteractable(found);
          }
        }}
      />

      {isMinigameActive && (
        <>
          <div className="arcade-touch-controls" aria-label="Arcade Controls">
            <div className="arcade-dpad">
              {DPAD_BUTTONS.map(({ label, event, modifier }) => (
                <button
                  key={event}
                  type="button"
                  onClick={() => window.dispatchEvent(new Event(`arcade:${event}`))}
                  className={`arcade-dpad-btn ${modifier}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('arcade:fire'))}
              className="arcade-fire-btn"
            >
              FIRE / OK
            </button>
          </div>

          <div className="arcade-desktop-hint">
            ARROWS / WASD — MOVE &nbsp; | &nbsp; SPACE / ENTER — FIRE
          </div>
        </>
      )}

      <Canvas
        className="app-canvas"
        dpr={canvasDpr}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Scene />
      </Canvas>
    </div>
  );
}

export default App;