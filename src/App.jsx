import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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

const SLIDER_MAX_OFFSET = 36;
const SLIDER_DEADZONE = 0.28;
const CANVAS_GL_CONFIG = { antialias: true, powerPreference: 'high-performance' };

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
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const sliderPadRef = useRef(null);
  const knobRef = useRef(null);
  const activePointerIdRef = useRef(null);
  const activeDirsRef = useRef({ up: false, down: false, left: false, right: false });
  const fireIntervalRef = useRef(null);

  const lang = settings.language || 'ru';
  const t = UI_TEXT[lang] || UI_TEXT.ru;

  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
    confirmText: 'OK',
    cancelText: null,
    onClose: null,
  });

  const closeModal = useCallback(() => {
    setModalConfig((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleSelectInteractable = useCallback(
    (item) => {
      setActiveInteractable(item.id);
      if (item.characterAnim) {
        setCharacterAnimation(item.characterAnim);
      }
      setIsMenuOpen(false);
    },
    [setActiveInteractable, setCharacterAnimation]
  );

  const handleResetOverview = useCallback(() => {
    setActiveInteractable(null);
    setCharacterAnimation('Sitting');
    setIsMenuOpen(false);
  }, [setActiveInteractable, setCharacterAnimation]);

  const handleBackToAbout = useCallback(() => {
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
    setIsMenuOpen(false);
  }, [activeInteractable, handleResetOverview, setActiveInteractable, setCharacterAnimation]);

  const handleStart = useCallback(() => {
    setIsPlaying(true);
    setCharacterAnimation('Sitting');
  }, [setIsPlaying, setCharacterAnimation]);

  const handleSettings = useCallback(() => {
    setIsSettingsOpen(true);
  }, []);

  const handleExit = useCallback(() => {
    setModalConfig({
      isOpen: true,
      title: t.exitTitle,
      message: t.exitMessage,
      onConfirm: () => {
        window.location.href = 'https://www.google.com';
      },
      confirmText: t.yes,
      cancelText: t.no,
      onClose: closeModal,
    });
  }, [t.exitTitle, t.exitMessage, t.yes, t.no, closeModal]);

  const isDialogueOpen = isPlaying && activeInteractable === 'about';
  const isMinigameActive = isPlaying && activeInteractable === 'minigame';
  const canvasDpr = useMemo(
    () => (settings.graphicsQuality === 'low' ? [0.75, 0.75] : [1, 1]),
    [settings.graphicsQuality]
  );

  useEffect(() => {
    soundEngine.syncState({
      isPlaying,
      masterVolume: settings.masterVolume,
      musicMuted: settings.musicMuted,
      isDialogueOpen,
    });
  }, [isPlaying, settings.masterVolume, settings.musicMuted, isDialogueOpen]);

  // Escape: настройки -> модалка -> меню -> выход из локации/диалога -> выход из игры
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();

      if (isSettingsOpen) {
        setIsSettingsOpen(false);
        return;
      }

      if (modalConfig.isOpen) {
        modalConfig.onClose?.();
        return;
      }

      if (isMenuOpen) {
        setIsMenuOpen(false);
        return;
      }

      if (!isPlaying) {
        handleExit();
        return;
      }

      if (activeInteractable) {
        setActiveInteractable(null);
        setCharacterAnimation('Sitting');
        return;
      }

      handleExit();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isSettingsOpen,
    modalConfig,
    isMenuOpen,
    isPlaying,
    activeInteractable,
    setActiveInteractable,
    setCharacterAnimation,
    handleExit,
  ]);

  // Клавиатура для аркады
  useEffect(() => {
    if (!isMinigameActive) return;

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
  }, [isMinigameActive]);

  const syncSliderDirections = useCallback((nextDirs) => {
    const prev = activeDirsRef.current;
    ['up', 'down', 'left', 'right'].forEach((dir) => {
      if (prev[dir] !== nextDirs[dir]) {
        window.dispatchEvent(
          new CustomEvent('arcade:direction', {
            detail: { direction: dir, pressed: nextDirs[dir] },
          })
        );
      }
    });
    activeDirsRef.current = nextDirs;
  }, []);

  const resetSlider = useCallback(() => {
    activePointerIdRef.current = null;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
    syncSliderDirections({ up: false, down: false, left: false, right: false });
  }, [syncSliderDirections]);

  const stopAutoFire = useCallback(() => {
    if (fireIntervalRef.current) {
      clearInterval(fireIntervalRef.current);
      fireIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isMinigameActive) {
      resetSlider();
      stopAutoFire();
    }
  }, [isMinigameActive, resetSlider, stopAutoFire]);

  useEffect(() => {
    return () => {
      resetSlider();
      stopAutoFire();
    };
  }, [resetSlider, stopAutoFire]);

  const updateSliderFromClientPos = useCallback(
    (clientX, clientY) => {
      const pad = sliderPadRef.current;
      if (!pad) return;

      const rect = pad.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist > SLIDER_MAX_OFFSET) {
        const scale = SLIDER_MAX_OFFSET / dist;
        dx *= scale;
        dy *= scale;
      }

      if (knobRef.current) {
        knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
      }

      const normX = dx / SLIDER_MAX_OFFSET;
      const normY = dy / SLIDER_MAX_OFFSET;

      syncSliderDirections({
        left: normX < -SLIDER_DEADZONE,
        right: normX > SLIDER_DEADZONE,
        up: normY < -SLIDER_DEADZONE,
        down: normY > SLIDER_DEADZONE,
      });
    },
    [syncSliderDirections]
  );

  const handleSliderPointerDown = (e) => {
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateSliderFromClientPos(e.clientX, e.clientY);
  };

  const handleSliderPointerMove = (e) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateSliderFromClientPos(e.clientX, e.clientY);
  };

  const handleSliderPointerUp = (e) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    resetSlider();
  };

  const handleFirePointerDown = (e) => {
    e.preventDefault();
    window.dispatchEvent(new Event('arcade:fire'));
    stopAutoFire();
    fireIntervalRef.current = setInterval(() => {
      window.dispatchEvent(new Event('arcade:fire'));
    }, 190);
  };

  return (
    <div
      className={`app-shell ${isMinigameActive ? 'app-shell--arcade' : ''}`}
      data-cursor-mode={isPlaying ? 'game' : 'menu'}
    >
      <RetroLoader />

      <div className="app-top-left-bar">
        <button
          onClick={handleSettings}
          className={`app-btn ${isSettingsOpen ? 'app-btn--active' : ''}`}
        >
          {t.settings}
        </button>
      </div>

      {!isPlaying && (
        <MainMenu
          onStart={handleStart}
          onSettings={handleSettings}
          onExit={handleExit}
        />
      )}

      {isSceneLoaded && <MiniPlayer isDialogueOpen={isDialogueOpen} />}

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

      <div className="app-top-right-bar">
        <button
          type="button"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          className={`app-btn app-btn--orbit ${isMenuOpen ? 'app-btn--selected' : ''}`}
        >
          {isMenuOpen ? 'CLOSE' : 'MENU'}
        </button>

        {isMenuOpen && (
          <div className="app-menu-dropdown">
            {isPlaying && (
              <>
                <div className="app-menu-section">
                  <div className="app-menu-label">
                    {lang === 'en' ? 'LOCATIONS' : 'ЛОКАЦИИ'}
                  </div>
                  <div className="app-menu-row">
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
                      type="button"
                      onClick={handleResetOverview}
                      className={`app-btn app-btn--overview ${!activeInteractable ? 'app-btn--active' : ''}`}
                    >
                      {t.overview}
                    </button>
                  </div>

                  {INTERACTABLES.map((item) => {
                    const isSelected = activeInteractable === item.id;
                    const itemTitle = item.title?.[lang] || item.title?.ru || item.title;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectInteractable(item)}
                        className={`app-btn app-btn--compact ${isSelected ? 'app-btn--selected' : ''}`}
                      >
                        {item.step}. {itemTitle}
                      </button>
                    );
                  })}
                </div>

                <div className="app-menu-divider" />

                <div className="app-menu-section">
                  <div className="app-menu-label">ANIM</div>
                  <div className="app-menu-row">
                    <button
                      type="button"
                      className="app-btn app-btn--compact"
                      onClick={() => setCharacterAnimation('idle')}
                    >
                      Idle
                    </button>
                    <button
                      type="button"
                      className="app-btn app-btn--compact"
                      onClick={() => setCharacterAnimation('Sitting')}
                    >
                      Sitting
                    </button>
                    <button
                      type="button"
                      className="app-btn app-btn--compact"
                      onClick={() => setCharacterAnimation('SittingDisapproval')}
                    >
                      Disapproval
                    </button>
                  </div>
                </div>

                <div className="app-menu-divider" />
              </>
            )}

            <div className="app-menu-section">
              <div className="app-menu-label">DEBUG</div>
              <div className="app-menu-row">
                <button
                  type="button"
                  onClick={() => setDebugOrbit(!debugOrbit)}
                  className={`app-btn app-btn--orbit ${debugOrbit ? 'app-btn--selected' : ''}`}
                >
                  {debugOrbit ? 'ORBIT: ON' : 'ORBIT: OFF'}
                </button>

                {debugOrbit && (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('debug:log-camera'))}
                    className="app-btn app-btn--log"
                  >
                    LOG POS
                  </button>
                )}
              </div>
            </div>

            <div className="app-menu-divider" />

            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                handleExit();
              }}
              className="app-btn app-btn--compact"
            >
              {lang === 'en' ? 'EXIT' : 'ВЫХОД'}
            </button>
          </div>
        )}
      </div>

      {settings.crtEnabled && <div className="crt-overlay" />}

      <CharacterDialogue
        isOpen={isDialogueOpen}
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
            <div
              ref={sliderPadRef}
              className="arcade-slider-pad"
              onPointerDown={handleSliderPointerDown}
              onPointerMove={handleSliderPointerMove}
              onPointerUp={handleSliderPointerUp}
              onPointerCancel={resetSlider}
              onLostPointerCapture={resetSlider}
            >
              <div className="arcade-slider-crosshair-h" />
              <div className="arcade-slider-crosshair-v" />
              <div
                ref={knobRef}
                className="arcade-slider-knob"
                style={{ transform: 'translate(0px, 0px)' }}
              />
            </div>

            <button
              type="button"
              onPointerDown={handleFirePointerDown}
              onPointerUp={stopAutoFire}
              onPointerCancel={stopAutoFire}
              onPointerLeave={stopAutoFire}
              className="arcade-fire-btn"
            >
              FIRE / OK
            </button>
          </div>

          <div className="arcade-desktop-hint">
            ARROWS / WASD — MOVE &nbsp; | &nbsp; SPACE / ENTER — FIRE &nbsp; | &nbsp; ESC — BACK
          </div>
        </>
      )}

      <Canvas
        className="app-canvas"
        dpr={canvasDpr}
        gl={CANVAS_GL_CONFIG}
      >
        <Scene />
      </Canvas>
    </div>
  );
}

export default App;