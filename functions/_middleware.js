/**
 * Cloudflare Pages middleware: makes link previews (WhatsApp, LinkedIn, X) point at the domain
 * the page was opened on. The built index.html carries one address; this swaps it for the
 * visitor's own host when that host is one of ours, so the preview image is always reachable.
 *
 * Runs only on Cloudflare Pages, and only if this `functions` folder sits in the Pages
 * project's root directory (here: `project/`).
 */
const HOSTS = new Set(['trustfort.in', 'www.trustfort.in', 'trustfort.d.cosmolith.in', 'trustfort.pages.dev'])

// also allow preview deployments such as abc123.trustfort.pages.dev
const allowed = (host) => HOSTS.has(host) || host.endsWith('.trustfort.pages.dev')

export async function onRequest({ request, next }) {
  const response = await next()
  const host = new URL(request.url).hostname
  const type = response.headers.get('content-type') || ''
  if (!type.includes('text/html') || !allowed(host)) return response

  const origin = `https://${host}`
  const swap = {
    element(el) {
      const value = el.getAttribute('content')
      if (!value) return
      try {
        const url = new URL(value)
        el.setAttribute('content', origin + url.pathname + url.search)
      } catch {
        // not an absolute URL: leave it alone
      }
    },
  }

  return new HTMLRewriter()
    .on('meta[property="og:url"]', swap)
    .on('meta[property="og:image"]', swap)
    .on('meta[name="twitter:image"]', swap)
    .transform(response)
}
