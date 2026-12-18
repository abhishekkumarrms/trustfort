import React, { useEffect, useRef, useState } from 'react';
import { gsap } from '@/lib/gsap';
import { useCursor, type CursorPosition } from './CursorContext';
import './GlobalCursor.css';

const getPositionStyles = (pos: CursorPosition): React.CSSProperties => {
  const offset = '15px';
  switch (pos) {
    case 'top-left': return { bottom: offset, right: offset };
    case 'top-center': return { bottom: offset, left: '50%', transform: 'translateX(-50%)' };
    case 'top-right': return { bottom: offset, left: offset };
    case 'center-left': return { right: offset, top: '50%', transform: 'translateY(-50%)' };
    case 'center-center': return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
    case 'center-right': return { left: offset, top: '50%', transform: 'translateY(-50%)' };
    case 'bottom-left': return { top: offset, right: offset };
    case 'bottom-center': return { top: offset, left: '50%', transform: 'translateX(-50%)' };
    case 'bottom-right':
    default: return { top: offset, left: offset };
  }
};

const getTransformOrigin = (pos: CursorPosition): string => {
  switch(pos) {
    case 'top-left': return 'bottom right';
    case 'top-center': return 'bottom center';
    case 'top-right': return 'bottom left';
    case 'center-left': return 'center right';
    case 'center-center': return 'center center';
    case 'center-right': return 'center left';
    case 'bottom-left': return 'top right';
    case 'bottom-center': return 'top center';
    case 'bottom-right':
    default: return 'top left';
  }
};

const GlobalCursor: React.FC = () => {
  // Mobile / Touch Detection State
  const [hasMouse, setHasMouse] = useState(true);

  const masterRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  
  const { cursorState } = useCursor();
  const { isActive, content, styles, inverse, position } = cursorState;

  const [renderedContent, setRenderedContent] = useState<React.ReactNode | null>(null);

  // 1. Detect if the device supports a fine pointer (mouse)
  useEffect(() => {
    const mql = window.matchMedia('(pointer: fine)');
    setHasMouse(mql.matches);

    // Optional: listen for changes in case a user plugs in a mouse
    const handler = (e: MediaQueryListEvent) => setHasMouse(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // 2. Instant Zero-Latency Tracking
  useEffect(() => {
    if (!hasMouse || !masterRef.current) return;

    const xSet = gsap.quickSetter(masterRef.current, "x", "px");
    const ySet = gsap.quickSetter(masterRef.current, "y", "px");

    const handleMouseMove = (e: MouseEvent) => {
      xSet(e.clientX);
      ySet(e.clientY);
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [hasMouse]);

  // 3. Ultra-Smooth Entry / Exit Animations
  useEffect(() => {
    if (!hasMouse) return;

    if (isActive && content) {
      setRenderedContent(content);
      gsap.to(popupRef.current, {
        opacity: 1,
        scale: 1,
        duration: 0.5, 
        ease: "expo.out", 
        overwrite: "auto" 
      });
    } else if (!isActive && renderedContent) {
      gsap.to(popupRef.current, {
        opacity: 0,
        scale: 0.8, 
        duration: 0.3, 
        ease: "power4.out", 
        overwrite: "auto",
        onComplete: () => setRenderedContent(null)
      });
    }
  }, [isActive, content, hasMouse]);

  // If it's a mobile/touch device, don't render the cursor at all!
  if (!hasMouse) return null;

  return (
    <div
      ref={masterRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        margin: 0,
        padding: 0,
        pointerEvents: 'none', 
        zIndex: 9999,
        mixBlendMode: inverse ? 'difference' : 'normal',
      }}
    >
      <div style={{ position: 'absolute', ...getPositionStyles(position) }}>
        <div
          ref={popupRef}
          style={{
            opacity: 0,
            scale: 0.8, 
            margin: 0, 
            padding: 0, 
            transformOrigin: getTransformOrigin(position), 
            backgroundColor: inverse ? '#fff' : 'transparent', 
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            whiteSpace: 'nowrap',
            transition: 'width 0.5s cubic-bezier(0.16, 1, 0.3, 1), height 0.5s cubic-bezier(0.16, 1, 0.3, 1), border-radius 0.5s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.4s ease',
            ...styles, 
          }}
        >
          {renderedContent}
        </div>
      </div>
    </div>
  );
};

export default GlobalCursor;