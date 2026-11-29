import React, { useEffect, useState } from 'react';
import { ABOUT_DIALOGUE } from '../data/aboutDialogue';
import { useGameStore } from '../store/useGameStore';
import { soundEngine } from '../utils/soundEngine';

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();

    if (mq.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, [breakpoint]);

  return isMobile;
}

export function CharacterDialogue({
  isOpen,
  onClose,
  onSelectLocation,
}) {
  const isMobile = useIsMobile(768);

  const lang = useGameStore((state) => state.settings.language) || 'ru';
  const setCharacterAnimation = useGameStore((state) => state.setCharacterAnimation);
  const seenDialogueNodes = useGameStore((state) => state.seenDialogueNodes);
  const markDialogueNodeSeen = useGameStore((state) => state.markDialogueNodeSeen);
  const lastVisitedLocation = useGameStore((state) => state.lastVisitedLocation);
  const clearLastVisitedLocation = useGameStore((state) => state.clearLastVisitedLocation);

  const [nodeId, setNodeId] = useState(ABOUT_DIALOGUE.startNodeId);
  const [history, setHistory] = useState([]);
  const [hoveredChoiceId, setHoveredChoiceId] = useState(null);
  const [typedLength, setTypedLength] = useState(0);
  const [activeText, setActiveText] = useState('');

  const currentNode = ABOUT_DIALOGUE.nodes[nodeId] || ABOUT_DIALOGUE.nodes.root;
  const isTypingDone = typedLength >= activeText.length;

  useEffect(() => {
    if (!isOpen) return;

    const rootNode = ABOUT_DIALOGUE.nodes[ABOUT_DIALOGUE.startNodeId];
    setNodeId(ABOUT_DIALOGUE.startNodeId);
    setHistory([]);
    setHoveredChoiceId(null);

    const reaction =
      lastVisitedLocation && rootNode?.locationReactions?.[lastVisitedLocation];

    if (reaction) {
      setActiveText(reaction[lang] || reaction.ru || '');
      clearLastVisitedLocation();
    } else if (seenDialogueNodes.includes(rootNode.id) && rootNode.revisitText) {
      setActiveText(rootNode.revisitText[lang] || rootNode.revisitText.ru || '');
    } else {
      setActiveText(rootNode.text?.[lang] || rootNode.text?.ru || '');
    }

    if (rootNode.anim) {
      setCharacterAnimation(rootNode.anim);
    }

    markDialogueNodeSeen(rootNode.id);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !currentNode) return;

    if (currentNode.anim) {
      setCharacterAnimation(currentNode.anim);
    }

    if (currentNode.id !== ABOUT_DIALOGUE.startNodeId) {
      const alreadySeen = seenDialogueNodes.includes(currentNode.id);
      const sourceText =
        alreadySeen && currentNode.revisitText
          ? currentNode.revisitText
          : currentNode.text;

      setActiveText(sourceText?.[lang] || sourceText?.ru || '');
      markDialogueNodeSeen(currentNode.id);
    }
  }, [nodeId, lang]);

  useEffect(() => {
    if (!isOpen) return;
    setTypedLength(0);

    if (!activeText) return;

    const interval = setInterval(() => {
      setTypedLength((prev) => {
        if (prev >= activeText.length) {
          clearInterval(interval);
          return prev;
        }
        return prev + 2;
      });
    }, 16);

    return () => clearInterval(interval);
  }, [isOpen, activeText]);

  useEffect(() => {
    const typingActive = Boolean(isOpen && !isTypingDone && activeText.length > 0);
    soundEngine.syncState({
      isDialogueOpen: Boolean(isOpen),
      isTyping: typingActive,
    });

    if (!isOpen) {
      soundEngine.syncState({
        isDialogueOpen: false,
        isTyping: false,
      });
    }
  }, [isOpen, isTypingDone, activeText.length]);

  useEffect(() => {
    return () => {
      soundEngine.syncState({
        isDialogueOpen: false,
        isTyping: false,
      });
    };
  }, []);

  if (!isOpen) return null;

  const visibleText = isTypingDone ? activeText : activeText.slice(0, typedLength);

  const handleTextClick = () => {
    if (!isTypingDone) {
      setTypedLength(activeText.length);
      soundEngine.syncState({
        isDialogueOpen: true,
        isTyping: false,
      });
    }
  };

  const handleStepBack = () => {
    soundEngine.playUiClick();
    if (history.length > 0) {
      const prevId = history[history.length - 1];
      setHistory((prev) => prev.slice(0, -1));
      setNodeId(prevId);
    } else {
      soundEngine.syncState({
        isDialogueOpen: false,
        isTyping: false,
      });
      onClose();
    }
  };

  const handleCloseClick = () => {
    soundEngine.playUiClick();
    soundEngine.syncState({
      isDialogueOpen: false,
      isTyping: false,
    });
    onClose();
  };

  const handleChoiceClick = (choice) => {
    soundEngine.playUiClick();
    if (choice.actionLocation) {
      soundEngine.syncState({
        isDialogueOpen: false,
        isTyping: false,
      });
      if (onSelectLocation) onSelectLocation(choice.actionLocation);
      return;
    }
    if (choice.nextId && ABOUT_DIALOGUE.nodes[choice.nextId]) {
      setHistory((prev) => [...prev, nodeId]);
      setNodeId(choice.nextId);
    }
  };

  // На десктопе — аккуратно сдвинутое от правого края по центру по вертикали,
  // на телефоне — внизу по центру.
  const positionStyle = isMobile
    ? {
        top: 'auto',
        bottom: 'clamp(64px, 10dvh, 92px)',
        left: '50%',
        right: 'auto',
        transform: 'translateX(-50%)',
        width: 'min(520px, calc(100vw - 20px))',
        maxHeight: 'min(56dvh, calc(100dvh - 136px))',
      }
    : {
        top: '50%',
        bottom: 'auto',
        left: 'auto',
        right: 'clamp(36px, 5vw, 88px)',
        transform: 'translateY(-50%)',
        width: 'min(540px, 46vw)',
        maxHeight: 'min(74dvh, calc(100dvh - 130px))',
      };

  return (
    <aside
      className="character-dialogue"
      aria-label="Character Dialogue"
      style={{
        position: 'fixed',
        ...positionStyle,
        overflowY: 'auto',
        zIndex: 2300,
        background: 'var(--retro-card-bg)',
        color: 'var(--retro-text)',
        borderTop: '2px solid var(--retro-bevel-light)',
        borderLeft: '2px solid var(--retro-bevel-light)',
        borderRight: '2px solid var(--retro-bevel-dark)',
        borderBottom: '2px solid var(--retro-bevel-dark)',
        boxShadow: '2px 2px 0px var(--retro-bg), 8px 8px 0px rgba(0, 0, 0, 0.88)',
        padding: '3px',
        fontFamily: 'var(--retro-font)',
        pointerEvents: 'auto',
      }}
    >
      {/* Строка заголовка окна */}
      <div
        style={{
          background: 'linear-gradient(90deg, var(--retro-title-start) 0%, var(--retro-title-end) 100%)',
          color: 'var(--retro-text)',
          padding: isMobile ? '4px 7px' : '5px 8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid var(--retro-bevel-dark)',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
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
              fontSize: isMobile ? '0.64rem' : 'clamp(0.68rem, 1.1vw, 0.76rem)',
              letterSpacing: isMobile ? '1px' : '1.6px',
              color: 'var(--retro-indicator-on)',
              fontWeight: 'bold',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            [{String(currentNode.id).toUpperCase()}]
          </span>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={handleStepBack}
            style={{
              background: 'var(--retro-surface-raised)',
              color: 'var(--retro-text)',
              borderTop: '2px solid var(--retro-bevel-light)',
              borderLeft: '2px solid var(--retro-bevel-light)',
              borderRight: '2px solid var(--retro-bevel-dark)',
              borderBottom: '2px solid var(--retro-bevel-dark)',
              padding: isMobile ? '3px 8px' : '4px 10px',
              fontSize: isMobile ? '0.62rem' : 'clamp(0.66rem, 1vw, 0.72rem)',
              letterSpacing: '1px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {lang === 'en' ? 'BACK' : 'НАЗАД'}
          </button>

          <button
            type="button"
            onClick={handleCloseClick}
            style={{
              background: 'var(--retro-title-start)',
              color: 'var(--retro-text)',
              borderTop: '2px solid var(--retro-accent-bright)',
              borderLeft: '2px solid var(--retro-accent-bright)',
              borderRight: '2px solid var(--retro-bevel-dark)',
              borderBottom: '2px solid var(--retro-bevel-dark)',
              padding: isMobile ? '3px 8px' : '4px 10px',
              fontSize: isMobile ? '0.62rem' : 'clamp(0.66rem, 1vw, 0.72rem)',
              letterSpacing: '1px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {lang === 'en' ? 'CLOSE' : 'ЗАКРЫТЬ'}
          </button>
        </div>
      </div>

      {/* Тело диалога */}
      <div
        style={{
          padding: isMobile ? '9px' : 'clamp(12px, 1.5vw, 16px)',
          display: 'flex',
          flexDirection: 'column',
          gap: isMobile ? '8px' : '12px',
        }}
      >
        <div
          onClick={handleTextClick}
          title={!isTypingDone ? (lang === 'en' ? 'Click to skip' : 'Кликни, чтобы дописать') : undefined}
          style={{
            cursor: !isTypingDone ? 'pointer' : 'default',
            padding: isMobile ? '8px 10px' : '12px 14px',
            background: 'var(--retro-surface-sunken)',
            borderTop: '2px solid var(--retro-bevel-dark)',
            borderLeft: '2px solid var(--retro-bevel-dark)',
            borderRight: '2px solid var(--retro-bevel-light)',
            borderBottom: '2px solid var(--retro-bevel-light)',
            minHeight: isMobile ? '64px' : '84px',
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: isMobile ? '0.8rem' : 'clamp(0.9rem, 1.35vw, 1.12rem)',
              lineHeight: isMobile ? 1.38 : 1.45,
              letterSpacing: '0.4px',
              color: 'var(--retro-text)',
              wordBreak: 'break-word',
            }}
          >
            {visibleText}
            <span
              style={{
                display: 'inline-block',
                marginLeft: '4px',
                color: 'var(--retro-indicator-on)',
                opacity: isTypingDone ? 0.85 : 1,
              }}
            >
              {isTypingDone ? '▼' : '▌'}
            </span>
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: isMobile ? '6px' : '8px',
          }}
        >
          {(currentNode.choices || []).map((choice, idx) => {
            const choiceLabel = choice.label?.[lang] || choice.label?.ru || '';
            const isHovered = hoveredChoiceId === choice.id;
            const isLocationJump = Boolean(choice.actionLocation);
            const isSeenBranch =
              Boolean(choice.nextId) && seenDialogueNodes.includes(choice.nextId);

            return (
              <button
                key={choice.id}
                type="button"
                onMouseEnter={() => setHoveredChoiceId(choice.id)}
                onMouseLeave={() => setHoveredChoiceId(null)}
                onClick={() => handleChoiceClick(choice)}
                style={{
                  textAlign: 'left',
                  background: isHovered
                    ? isLocationJump
                      ? 'var(--retro-accent)'
                      : 'var(--retro-surface-raised)'
                    : isLocationJump
                      ? 'var(--retro-title-start)'
                      : 'var(--retro-surface-sunken)',
                  color: isSeenBranch && !isHovered ? 'var(--retro-text-muted)' : 'var(--retro-text)',
                  borderTop: isHovered
                    ? '2px solid var(--retro-indicator-on)'
                    : '2px solid var(--retro-bevel-light)',
                  borderLeft: isLocationJump
                    ? '5px solid var(--retro-accent-bright)'
                    : isHovered
                      ? '5px solid var(--retro-indicator-on)'
                      : isSeenBranch
                        ? '5px solid var(--retro-border)'
                        : '5px solid var(--retro-bevel-light)',
                  borderRight: '2px solid var(--retro-bevel-dark)',
                  borderBottom: '2px solid var(--retro-bevel-dark)',
                  padding: isMobile ? '7px 10px' : '9px 13px',
                  fontSize: isMobile ? '0.7rem' : 'clamp(0.76rem, 1.05vw, 0.86rem)',
                  lineHeight: 1.32,
                  letterSpacing: '0.4px',
                  cursor: 'pointer',
                  transform: isHovered && !isMobile ? 'translateX(4px)' : 'translateX(0)',
                  transition: 'transform 0.08s ease, background 0.12s ease, border-color 0.12s ease',
                  wordBreak: 'break-word',
                }}
              >
                <span
                  style={{
                    color: isLocationJump ? 'var(--retro-indicator-off)' : 'var(--retro-indicator-on)',
                    marginRight: '6px',
                  }}
                >
                  {isHovered ? '▶' : `${idx + 1}.`}
                </span>
                {choiceLabel}
                {isSeenBranch && (
                  <span
                    style={{
                      marginLeft: '6px',
                      fontSize: isMobile ? '0.6rem' : '0.68rem',
                      color: 'var(--retro-text-muted)',
                      opacity: 0.75,
                    }}
                  >
                    [{lang === 'en' ? 'READ' : 'ЧИТАНО'}]
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}