import { CONTACT, type ContactPath } from './contact.data'

/**
 * Where the forms are sent.
 *
 * Set VITE_CONTACT_ENDPOINT (e.g. in .env.local or the hosting dashboard) to any endpoint that accepts a
 * multipart/form-data POST — your own API, or a form service such as Formspree, Web3Forms or Basin.
 * Every submission includes a `form` field ("project" | "vendor" | "career") and any uploaded files.
 *
 * Until it is set, sending opens the visitor's email app with the details written out
 * (email links cannot carry attachments, so the visitor is told which files to attach).
 */
const ENDPOINT = (import.meta.env.VITE_CONTACT_ENDPOINT as string | undefined)?.trim()

export type SubmitResult = 'sent' | 'email'

export async function submitContact(path: ContactPath, form: HTMLFormElement): Promise<SubmitResult> {
  return submitContactData(path, new FormData(form))
}

/** Same as `submitContact`, from data already gathered (the guided contact page builds its own). */
export async function submitContactData(path: ContactPath, data: FormData): Promise<SubmitResult> {
  data.set('form', path.id)
  data.set('subject', `${path.form.subject} — TrustFort website`)

  if (ENDPOINT) {
    const response = await fetch(ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
    if (!response.ok) throw new Error(`Form service answered ${response.status}`)
    return 'sent'
  }

  const value = (name: string) => String(data.get(name) ?? '').trim()
  const lines: string[] = []
  const files: string[] = []
  for (const field of path.form.fields) {
    if (field.type === 'file') {
      data
        .getAll(field.name)
        .forEach((entry) => entry instanceof File && entry.size > 0 && files.push(entry.name))
      continue
    }
    const v = value(field.name)
    if (v) lines.push(field.type === 'textarea' ? `\n${field.label}:\n${v}\n` : `${field.label}: ${v}`)
  }
  if (files.length) lines.push(`\nPlease attach: ${files.join(', ')}`)

  const who = value('company') || value('name') || value('contact')
  const subject = `${path.form.subject}${who ? ` — ${who}` : ''}`
  window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
  return 'email'
}
