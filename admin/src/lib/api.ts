import type { Account } from './types'

export const API = `${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8100').replace(/\/+$/, '')}/api/v1/admin`

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

// kept in memory only; a fresh copy arrives with the account on every page load
let csrf = ''
export const keepToken = (account: Account) => {
  csrf = account.csrf_token
  return account
}

const OFFLINE = new ApiError(0, 'offline', 'Could not reach the server. Check your connection and try again.')

function toError(status: number, body: unknown) {
  const error = (body as { error?: { code: string; message: string; fields?: Record<string, string> } } | null)?.error
  const fallback = status === 413 ? 'This file is too large.' : 'Something went wrong. Please try again.'
  return new ApiError(status, error?.code ?? 'error', error?.message ?? fallback, error?.fields)
}

export async function api<T = void>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const { method = options.body === undefined ? 'GET' : 'POST', body } = options
  const response = await fetch(API + path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(method !== 'GET' && { 'X-CSRF-Token': csrf }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw OFFLINE
  })
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok) throw toError(response.status, data)
  return data as T
}

/** Uploads with the browser's own progress figures. */
export function upload<T>(path: string, form: FormData, onProgress?: (share: number) => void, signal?: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', API + path)
    request.withCredentials = true
    request.setRequestHeader('X-CSRF-Token', csrf)
    request.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    request.onload = () => {
      let body: unknown = null
      try {
        body = JSON.parse(request.responseText)
      } catch {
        // an error page from a proxy
      }
      if (request.status >= 200 && request.status < 300) resolve(body as T)
      else reject(toError(request.status, body))
    }
    request.onerror = () => reject(OFFLINE)
    request.onabort = () => reject(new ApiError(0, 'cancelled', 'Upload cancelled.'))
    signal?.addEventListener('abort', () => request.abort())
    request.send(form)
  })
}

export const query = (params: Record<string, string | number | null | undefined>) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value !== null && value !== undefined && value !== '') search.set(key, String(value))
  return search.size ? `?${search}` : ''
}
