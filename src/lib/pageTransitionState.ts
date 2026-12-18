import { useSyncExternalStore } from 'react'

/**
 * What the route transition is doing, for components outside the page (the footer).
 * - phase: 'leaving' while the old page exits, 'entering' while the new one comes in
 * - hideFooterCta: the route handle of the page actually on screen (not the URL, which changes first)
 */
export interface PageTransitionState {
  phase: 'idle' | 'leaving' | 'entering'
  hideFooterCta: boolean
}

let state: PageTransitionState = { phase: 'idle', hideFooterCta: false }
const listeners = new Set<() => void>()

export function setPageTransitionState(next: Partial<PageTransitionState>) {
  const merged = { ...state, ...next }
  if (merged.phase === state.phase && merged.hideFooterCta === state.hideFooterCta) return
  state = merged
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePageTransitionState() {
  return useSyncExternalStore(subscribe, () => state)
}
