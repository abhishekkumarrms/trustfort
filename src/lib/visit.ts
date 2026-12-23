/* Where this visit came from, read once when the site opens, before any page change alters the address. */
const landing = new URLSearchParams(window.location.search)
const referrer = document.referrer

/** For hidden form fields that record something about the visit (Form Builder → Hidden). */
export function visitDetail(source: string) {
  if (source === 'page') return window.location.origin + window.location.pathname
  if (source === 'referrer') return referrer
  return source.startsWith('utm_') ? (landing.get(source) ?? '') : ''
}
