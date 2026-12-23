import { useSyncExternalStore } from 'react'
import { apiUrl, get, Missing, previewToken } from './api'
import type { ContentKey, Contents } from './types'

/**
 * Content for the pages. Route loaders call `ensure`, so it is ready before a page renders, and pages
 * read it with `useContent`. It is kept here rather than in the router because the page being left
 * stays on screen during a transition and still needs its own content.
 *
 * The newest copy comes from the API. If that fails or is slow, the last copy this browser saw is
 * used, then the one bundled with the site, so the site always opens.
 */
export type State<T> = { status: 'ready'; data: T } | { status: 'missing' } | { status: 'failed' }

const TIMEOUT = 2500
const memory = new Map<string, State<unknown>>()
const pending = new Map<string, Promise<void>>()
const listeners = new Set<() => void>()
const saved = (key: string) => `tf:v2:${key}`

function set(key: string, state: State<unknown>) {
  memory.set(key, state)
  listeners.forEach((listener) => listener())
}

function lastSeen(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(saved(key)) ?? 'null')
  } catch {
    return null
  }
}

function remember(key: string, data: unknown) {
  if (previewToken()) return // drafts never outlive the preview
  try {
    if (data === null) localStorage.removeItem(saved(key))
    else localStorage.setItem(saved(key), JSON.stringify(data))
  } catch {
    // storage is full or blocked: the bundled copy still covers an outage
  }
}

async function load(key: string) {
  if (apiUrl) {
    try {
      const data = await get(key, TIMEOUT)
      remember(key, data)
      return set(key, { status: 'ready', data })
    } catch (error) {
      if (error instanceof Missing) {
        remember(key, null)
        return set(key, { status: 'missing' })
      }
      const old = previewToken() ? null : lastSeen(key)
      if (old) return set(key, { status: 'ready', data: old })
    }
  }
  const { fallback } = await import('./fallback')
  const data = fallback(key)
  if (data) set(key, { status: 'ready', data })
  else set(key, { status: apiUrl ? 'failed' : 'missing' })
}

/** Resolves once there is something to show for `key`. Never rejects. */
export function ensure(key: ContentKey): Promise<void> {
  const state = memory.get(key)
  if (state && state.status !== 'failed') return Promise.resolve()
  let request = pending.get(key)
  if (!request) {
    request = load(key)
      .catch(() => set(key, { status: 'failed' }))
      .finally(() => pending.delete(key))
    pending.set(key, request)
  }
  return request
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const peek = <K extends ContentKey>(key: K) => memory.get(key) as State<Contents[K]> | undefined

export function useContentState<K extends ContentKey>(key: K) {
  return useSyncExternalStore(subscribe, () => peek(key))
}

/** Content the route's loader has already fetched, and which the bundled copy always covers. */
export function useContent<K extends 'site' | 'homepage' | 'projects' | 'forms' | `pages/${string}` & ContentKey>(key: K): Contents[K] {
  const state = useContentState(key)
  if (state?.status !== 'ready') throw new Error(`No content for ${key}. Add it to the route's loader.`)
  return state.data
}
