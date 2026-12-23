import { useEffect, useRef } from 'react'

interface Turnstile {
  render: (el: HTMLElement, options: { sitekey: string; theme: 'light'; size: 'flexible' }) => string
  remove: (id: string) => void
}

const SITE_KEY = ((import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? '').trim()
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let script: Promise<Turnstile> | null = null

const loadScript = () =>
  (script ??= new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = SCRIPT
    el.onload = () => resolve((window as unknown as { turnstile: Turnstile }).turnstile)
    el.onerror = () => {
      script = null
      reject(new Error('Turnstile could not be loaded'))
    }
    document.head.append(el)
  }))

/**
 * Keeps automated messages out: a field people never see, and Cloudflare Turnstile when
 * VITE_TURNSTILE_SITE_KEY is set. `attempt` changes after a failed send, as each check works once.
 */
export function FormGuard({ active, attempt }: { active: boolean; attempt: number }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!SITE_KEY || !active || !el) return
    let id: string | undefined
    let left = false
    loadScript().then(
      (turnstile) => {
        if (!left) id = turnstile.render(el, { sitekey: SITE_KEY, theme: 'light', size: 'flexible' })
      },
      () => {}, // the API then asks the visitor to try again
    )
    return () => {
      left = true
      if (id) void loadScript().then((turnstile) => turnstile.remove(id!))
    }
  }, [active, attempt])

  return (
    <>
      <div style={{ position: 'absolute', left: '-200vw', width: 1, height: 1, overflow: 'hidden' }} aria-hidden="true">
        <label>
          Fax number
          <input type="text" name="fax_number" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {SITE_KEY && <div ref={ref} style={{ marginTop: 24, maxWidth: 400 }} />}
    </>
  )
}
