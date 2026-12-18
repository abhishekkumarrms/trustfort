import React, { useEffect, useRef } from 'react';
import type { ReactNode, CSSProperties } from 'react';
import { useCursor, type CursorPosition } from './CursorContext';

interface CursorTriggerProps {
  children: ReactNode;
  cursorContent: ReactNode;
  cursorStyles?: CSSProperties;
  className?: string;
  inverse?: boolean;
  position?: CursorPosition; // <-- New optional position prop
}

const CursorTrigger: React.FC<CursorTriggerProps> = ({ 
  children, 
  cursorContent, 
  cursorStyles, 
  className,
  inverse = false,
  position = 'bottom-right'
}) => {
  const { setCursor, resetCursor } = useCursor();
  const hoveredRef = useRef(false);

  // If this trigger disappears while hovered (e.g. page change), mouseleave never fires,
  // so reset here to stop the cursor getting stuck on the next page
  useEffect(() => () => {
    if (hoveredRef.current) resetCursor();
  }, [resetCursor]);

  return (
    <div
      className={className}
      onMouseEnter={() => {
        hoveredRef.current = true;
        setCursor(cursorContent, cursorStyles, inverse, position);
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        resetCursor();
      }}
    >
      {children}
    </div>
  );
};

export default CursorTrigger;