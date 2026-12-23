/** Talks to the content API. Leave VITE_API_URL empty to use only the content bundled with the site. */
export const apiUrl = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').trim().replace(/\/+$/, '')

export class Missing extends Error {}

const PREVIEW = 'tf:preview'

/* The admin panel opens pages with ?preview=<token>. It is kept for this tab only and taken out of the
   address, so it cannot be shared by copying the link. */
let token: string | null = null
let expired = false
try {
  const here = new URL(window.location.href)
  const given = here.searchParams.get('preview')
  if (given) {
    sessionStorage.setItem(PREVIEW, given)
    here.searchParams.delete('preview')
    window.history.replaceState(window.history.state, '', here)
  }
  token = sessionStorage.getItem(PREVIEW)
} catch {
  // storage is blocked: no preview
}

export const previewToken = () => token
export const previewExpired = () => expired

export function leavePreview() {
  sessionStorage.removeItem(PREVIEW)
  window.location.reload()
}

export async function get(key: string, timeout: number): Promise<unknown> {
  const response = await fetch(`${apiUrl}/api/v1/public/${key}`, {
    headers: token ? { 'X-Preview-Token': token } : undefined,
    signal: AbortSignal.timeout(token ? 15000 : timeout),
  })
  if (response.status === 404) throw new Missing()
  if (response.status === 401 && token) {
    // an old preview link: carry on with the published site
    token = null
    expired = true
    sessionStorage.removeItem(PREVIEW)
    return get(key, timeout)
  }
  if (!response.ok) throw new Error(`The API answered ${response.status}`)
  return response.json()
}

export type Failure = { message: string; fields: Record<string, string> }

/** Sends a contact form. Resolves only once the API has stored it. */
export async function send(form: string, data: FormData): Promise<{ reference: string }> {
  const failed = (message: string, fields = {}): Failure => ({ message, fields })
  let response: Response
  try {
    if (!apiUrl) throw new Error('VITE_API_URL is not set')
    response = await fetch(`${apiUrl}/api/v1/public/forms/${form}/submit`, { method: 'POST', body: data })
  } catch {
    throw failed('')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok || !body?.reference) throw failed(body?.error?.message ?? '', body?.error?.fields ?? {})
  return body
}
