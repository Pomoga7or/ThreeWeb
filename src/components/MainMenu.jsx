import React, { useEffect, useState } from 'react';

function useViewport() {
  const getSize = () => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  const [viewport, setViewport] = useState(getSize);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewport(getSize());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return viewport;
}

export function MainMenu({ onStart, onSettings, onExit }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { width, height } = useViewport();

  const isMobile = width < 640;
  const isShortLandscape = !isMobile && height < 520;
  const isTablet = !isMobile && !isShortLandscape && width < 1024;

  const menuItems = [
    { label: 'играть', action: onStart },
    { label: 'настройки', action: onSettings },
    { label: 'выход', action: onExit },
  ];

  const blockWidth = isMobile
    ? 'min(360px, calc(100vw - 24px))'
    : isShortLandscape
      ? 'min(520px, 64vw)'
      : isTablet
        ? 'min(680px, 84vw)'
        : 'min(820px, 52vw)';

  const menuTitleFontSize = isMobile
    ? 'clamp(1.45rem, 6.8vw, 2rem)'
    : isShortLandscape
      ? 'clamp(1.8rem, 4.2vw, 2.4rem)'
      : isTablet
        ? 'clamp(2.6rem, 5.5vw, 4rem)'
        : 'clamp(3.2rem, 5vw, 5.4rem)';

  const menuTitlePadding = isMobile
    ? '22px 10px'
    : isShortLandscape
      ? '24px 12px'
      : isTablet
        ? '42px 16px'
        : 'clamp(44px, 7.5vh, 70px) clamp(16px, 1.8vw, 28px)';

  const itemFontSize = isMobile
    ? 'clamp(1.2rem, 5.6vw, 1.75rem)'
    : isShortLandscape
      ? 'clamp(1.25rem, 3vw, 1.8rem)'
      : isTablet
        ? 'clamp(1.75rem, 3.6vw, 2.5rem)'
        : 'clamp(1.9rem, 3.2vw, 3.4rem)';

  const itemPadding = isMobile
    ? '13px 16px'
    : isShortLandscape
      ? '11px 18px'
      : isTablet
        ? '16px 24px'
        : 'clamp(16px, 2.4vh, 24px) clamp(22px, 2.4vw, 34px)';

  const itemLetterSpacing = isMobile
    ? '1.5px'
    : 'clamp(1.5px, 0.22vw, 3.5px)';

  const activeBorderWidth = isMobile || isShortLandscape
    ? '12px'
    : isTablet
      ? '18px'
      : '24px';

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      width: '100vw',
      height: '100dvh',
      pointerEvents: 'none',
      zIndex: 1000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: isMobile ? 'center' : 'flex-start',
      paddingLeft: isMobile ? '12px' : isTablet ? '28px' : '50px',
      paddingRight: isMobile ? '12px' : '24px',
      overflow: 'hidden',
      boxSizing: 'border-box',
    }}>
      
      {/* Статичный фоновый контейнер */}
      <div style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 1,
      }}>
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: `url(${import.meta.env.BASE_URL}images/menuBack1.png)`,
          backgroundSize: 'cover', backgroundPosition: 'center',
          opacity: 0.25, mixBlendMode: 'screen',
        }} />
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: `url(${import.meta.env.BASE_URL}images/menuBack2.png)`,
          backgroundSize: 'cover', backgroundPosition: 'center',
          opacity: 0.2, mixBlendMode: 'screen',
        }} />
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: `url(${import.meta.env.BASE_URL}images/menuBack3.png)`,
          backgroundSize: 'cover', backgroundPosition: 'center',
          opacity: 0.2, mixBlendMode: 'overlay',
        }} />
      </div>

      {/* Темная виньетка */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(circle, rgba(10,10,10,0.1) 0%, rgba(0,0,0,0.85) 100%)',
        pointerEvents: 'none',
        zIndex: 2,
      }} />

      {/* Контейнер меню с наклоном */}
      <div style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        width: blockWidth,
        maxWidth: '100%',
        transform: isMobile ? 'rotate(-3deg) skewY(-3deg)' : 'rotate(-4deg) skewY(-4deg)',
        pointerEvents: 'auto',
        zIndex: 5,
        boxSizing: 'border-box',
      }}>

        {/* Вертикальная плашка MENU со рваными краями */}
        <div style={{
          background: 'var(--retro-card-bg)',
          color: 'var(--retro-text)',
          padding: menuTitlePadding,
          fontSize: menuTitleFontSize,
          letterSpacing: isMobile ? '4px' : '10px',
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
          borderRight: `${isMobile ? '10px' : '20px'} solid var(--retro-accent)`,
          boxShadow: '12px 12px 35px rgba(0,0,0,0.9)',
          zIndex: 2,
          textAlign: 'center',
          textShadow: '2px 2px 0px var(--retro-accent)',
          clipPath: 'polygon(0% 0%, 100% 2%, 95% 25%, 100% 50%, 94% 75%, 100% 98%, 0% 100%, 3% 50%)',
          flexShrink: 0,
        }}>
          MENU
        </div>

        {/* Кнопки со рваными краями (clipPath) и левым акцентом */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: isMobile ? '10px' : '14px',
          marginLeft: isMobile ? '8px' : '12px',
          flex: 1,
          minWidth: 0,
        }}>
          {menuItems.map((item, index) => {
            const isSelected = selectedIndex === index;
            const offsetLeft = index % 2 === 0 ? '0px' : isMobile ? '-4px' : '-12px';

            return (
              <div
                key={item.label}
                onMouseEnter={() => setSelectedIndex(index)}
                onClick={item.action}
                style={{
                  background: isSelected ? 'var(--retro-text)' : 'var(--retro-card-bg)',
                  color: isSelected ? '#000000' : 'var(--retro-text)',
                  padding: itemPadding,
                  fontSize: itemFontSize,
                  letterSpacing: itemLetterSpacing,
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  width: '100%',
                  boxSizing: 'border-box',
                  boxShadow: '8px 8px 25px rgba(0,0,0,0.85)',
                  borderLeft: isSelected ? `${activeBorderWidth} solid var(--retro-accent)` : '6px solid #333',
                  transition: 'background 0.1s ease, color 0.1s ease, transform 0.1s ease',
                  transform: `translateX(${offsetLeft}) ${isSelected ? `scale(1.015) translateX(${isMobile ? '6px' : '8px'})` : 'scale(1)'}`,
                  clipPath: 'polygon(0% 3%, 98% 0%, 100% 35%, 97% 70%, 100% 97%, 1% 100%, 3% 50%)',
                  textShadow: isSelected ? 'none' : '2px 2px 4px rgba(0,0,0,0.9)',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.label}
              </div>
            );
          })}
        </div>
      </div>

      <div className="crt-overlay" />
    </div>
  );
}