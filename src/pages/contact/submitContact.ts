import { send } from '@/cms/api'
import type { FormConfig } from '@/shared/forms/logic'

export interface SendError {
  /** Shown to the visitor. Empty when the API could not be reached. */
  message: string
  fields: Record<string, string>
}

/** Sends a form to the API. Returns only once it has been stored, and throws a `SendError` otherwise. */
export async function submitContact(form: FormConfig, element: HTMLFormElement, opened: number, source?: 'guided') {
  const data = new FormData(element)
  data.set('elapsed_ms', String(Math.round(performance.now() - opened)))
  // the API checks the answers against the version that was filled in
  if (form.version) data.set('form_version', String(form.version))
  if (source) data.set('source', source)
  // an empty file picker still sends an empty file
  for (const [name, value] of [...data]) if (value instanceof File && !value.size) data.delete(name)
  return send(form.slug, data)
}
