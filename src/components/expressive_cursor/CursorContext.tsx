import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useRef } from 'react';
import type { ReactNode, CSSProperties } from 'react';

export type CursorPosition = 
  | 'top-left' | 'top-center' | 'top-right' 
  | 'center-left' | 'center-center' | 'center-right' 
  | 'bottom-left' | 'bottom-center' | 'bottom-right';

interface CursorState {
  isActive: boolean;
  content: ReactNode | null;
  styles: CSSProperties;
  inverse: boolean;
  position: CursorPosition;
}

interface CursorContextType {
  cursorState: CursorState;
  setCursor: (content: ReactNode, styles?: CSSProperties, inverse?: boolean, position?: CursorPosition) => void;
  resetCursor: () => void;
}

const CursorContext = createContext<CursorContextType | undefined>(undefined);

export const CursorProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [cursorState, setCursorState] = useState<CursorState>({
    isActive: false,
    content: null,
    styles: {},
    inverse: false,
    position: 'bottom-right', // Default position
  });

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setCursor = useCallback((
    content: ReactNode, 
    styles: CSSProperties = {}, 
    inverse: boolean = false, 
    position: CursorPosition = 'bottom-right'
  ) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setCursorState({ isActive: true, content, styles, inverse, position });
  }, []);

  const resetCursor = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      setCursorState(prev => ({ ...prev, isActive: false }));
    }, 50); 
  }, []);

  // clear a pending reset if the provider unmounts
  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  const value = useMemo(
    () => ({ cursorState, setCursor, resetCursor }),
    [cursorState, setCursor, resetCursor],
  );

  return (
    <CursorContext.Provider value={value}>
      {children}
    </CursorContext.Provider>
  );
};

export const useCursor = (): CursorContextType => {
  const context = useContext(CursorContext);
  if (!context) throw new Error('useCursor must be used within a CursorProvider');
  return context;
};