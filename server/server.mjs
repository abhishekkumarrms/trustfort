/**
 * Serves the built website. No dependencies: Node.js only.
 *
 * - Built files with their cache times, byte ranges for video, and compression for text.
 * - Every page gets its own title, description, sharing image, canonical address and structured data, so search
 *   engines and link previews (WhatsApp, LinkedIn, X) see them without running JavaScript.
 * - A real 404 for pages that do not exist, and the redirects set in the admin panel.
 * - /sitemap.xml and /robots.txt, and /healthz for the load balancer.
 *
 * Page details come from the content API. If it does not answer in time, pages are served as they were built.
 * Settings are described in .env.example.
 */
import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, relative, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
}
const TEXT = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt'])
const API_TIMEOUT = 2000

const br = promisify(brotliCompress)
const gz = promisify(gzip)

const origin = (address) => {
  try {
    return new URL(address).origin
  } catch {
    return ''
  }
}

/** The addresses the page may load from. Everything else is refused by the browser. */
function contentPolicy({ publicApi, media }) {
  const files = [...new Set([origin(publicApi), origin(media)])].filter(Boolean).join(' ')
  const turnstile = 'https://challenges.cloudflare.com'
  return [
    "default-src 'self'",
    `script-src 'self' ${turnstile}`,
    "style-src 'self' 'unsafe-inline'", // animation libraries set style attributes
    `img-src 'self' data: blob: ${files}`,
    `media-src 'self' blob: ${files}`,
    "font-src 'self' data:",
    `connect-src 'self' ${origin(publicApi)}`,
    `frame-src ${turnstile} https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com`,
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ')
}

const cacheFor = (path) => {
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable' // names contain a content hash
  if (path.startsWith('/video/')) return 'public, max-age=2592000, stale-while-revalidate=86400'
  return 'public, max-age=86400'
}

const escape = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Writes a page's own details over the ones built into index.html. */
export function describe(html, meta, hidden) {
  const tag = (kind, name, value) => {
    const found = new RegExp(`<meta\\s+${kind}="${name}"[^>]*>`)
    html = html.replace(found, () => (value === null ? '' : `<meta ${kind}="${name}" content="${escape(value)}" />`))
  }
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(meta.title)}</title>`)
  tag('name', 'description', meta.description)
  tag('property', 'og:type', meta.type)
  tag('property', 'og:site_name', meta.site_name)
  for (const [kind, prefix] of [['property', 'og'], ['name', 'twitter']]) {
    tag(kind, `${prefix}:title`, meta.title)
    tag(kind, `${prefix}:description`, meta.description)
  }
  if (meta.canonical) tag('property', 'og:url', meta.canonical)
  if (meta.image?.url) {
    tag('property', 'og:image', meta.image.url)
    tag('name', 'twitter:image', meta.image.url)
    tag('property', 'og:image:alt', meta.image.alt || meta.title)
    // these describe the built-in picture
    for (const name of ['type', 'width', 'height']) tag('property', `og:image:${name}`, null)
  }
  const extra = []
  if (meta.canonical) extra.push(`<link rel="canonical" href="${escape(meta.canonical)}">`)
  if (hidden) extra.push('<meta name="robots" content="noindex">')
  // "<" is escaped so text can never close the script
  for (const item of meta.jsonld ?? []) extra.push(`<script type="application/ld+json">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>`)
  return html.replace('</head>', () => `${extra.join('')}</head>`)
}

/** `bytes=0-99` as [first, last]; null for the whole file, false when it cannot be answered. */
export function readRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '')
  if (!match || (!match[1] && !match[2])) return null
  const from = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const to = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  return from <= to && from < size ? [from, to] : false
}

export function createSite({ root, api = '', publicApi = api, media = '', secure = false }) {
  // only files found here at the start can ever be served
  const files = new Map()
  const base = resolve(root)
  for (const entry of readdirSync(base, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith('.') || entry.name === 'index.html') continue
    const file = join(entry.parentPath, entry.name)
    const { size, mtimeMs } = statSync(file)
    files.set(`/${relative(base, file).split(sep).join('/')}`, { file, size, ext: extname(file).toLowerCase(), etag: `"${size.toString(36)}-${Math.trunc(mtimeMs).toString(36)}"` })
  }
  const index = readFileSync(join(base, 'index.html'), 'utf8')
  const backend = api.replace(/\/+$/, '')
  const always = {
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-frame-options': 'SAMEORIGIN',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    ...(secure && { 'strict-transport-security': 'max-age=31536000' }),
  }
  const policy = contentPolicy({ publicApi, media })
  const packed = new Map()

  const ask = async (path) => {
    if (!backend) return null
    try {
      const response = await fetch(`${backend}/api/v1/public${path}`, { signal: AbortSignal.timeout(API_TIMEOUT) })
      return response.ok ? response : null
    } catch {
      return null
    }
  }

  const encodingFor = (request) => ['br', 'gzip'].find((name) => new RegExp(`\\b${name}\\b`).test(request.headers['accept-encoding'] ?? ''))
  const pack = (body, encoding, quality) =>
    encoding === 'br' ? br(body, { params: { [constants.BROTLI_PARAM_QUALITY]: quality } }) : gz(body)

  function send(request, response, status, headers, body = '') {
    response.writeHead(status, { ...always, ...headers, 'content-length': Buffer.byteLength(body) })
    response.end(request.method === 'HEAD' ? undefined : body)
  }

  async function sendFile(request, response, path, found) {
    const headers = { ...always, 'content-type': TYPES[found.ext] ?? 'application/octet-stream', 'cache-control': cacheFor(path), etag: found.etag }
    if (request.headers['if-none-match']?.includes(found.etag)) {
      response.writeHead(304, headers)
      return response.end()
    }
    if (TEXT.has(found.ext)) {
      headers.vary = 'accept-encoding'
      const encoding = found.size > 1024 && encodingFor(request)
      if (encoding) {
        const key = `${encoding} ${path}`
        // compressed once, then kept
        if (!packed.has(key)) packed.set(key, pack(readFileSync(found.file), encoding, 9))
        const body = await packed.get(key)
        response.writeHead(200, { ...headers, 'content-encoding': encoding, 'content-length': body.length })
        return response.end(request.method === 'HEAD' ? undefined : body)
      }
    }
    headers['accept-ranges'] = 'bytes'
    const range = readRange(request.headers.range, found.size)
    if (range === false) {
      response.writeHead(416, { ...always, 'content-range': `bytes */${found.size}` })
      return response.end()
    }
    const [start, end] = range ?? [0, found.size - 1]
    if (range) headers['content-range'] = `bytes ${start}-${end}/${found.size}`
    response.writeHead(range ? 206 : 200, { ...headers, 'content-length': found.size ? end - start + 1 : 0 })
    if (request.method === 'HEAD' || !found.size) return response.end()
    // a visitor who leaves early ends the stream; that is not an error
    pipeline(createReadStream(found.file, { start, end }), response, () => {})
  }

  async function sendSearchFile(request, response, path) {
    const answer = await ask(path)
    if (answer) return send(request, response, 200, { 'content-type': answer.headers.get('content-type'), 'cache-control': 'public, max-age=300' }, await answer.text())
    if (path === '/robots.txt') return send(request, response, 200, { 'content-type': TYPES['.txt'] }, 'User-agent: *\nAllow: /\n')
    send(request, response, 503, { 'content-type': TYPES['.txt'], 'retry-after': '300' }, 'Not available right now.')
  }

  async function sendPage(request, response, url) {
    const answer = await ask(`/meta?path=${encodeURIComponent(url.pathname)}`)
    const meta = await answer?.json().catch(() => null)
    if (meta?.redirect) return send(request, response, meta.status, { location: meta.redirect, 'cache-control': 'public, max-age=300' })
    const preview = url.searchParams.has('preview')
    const headers = {
      'content-type': TYPES['.html'],
      // pages change with their content, so browsers always ask again
      'cache-control': preview ? 'no-store' : 'public, max-age=0, must-revalidate',
      'content-security-policy': policy,
      vary: 'accept-encoding',
    }
    let body = Buffer.from(meta ? describe(index, meta, meta.noindex || preview) : index)
    const encoding = encodingFor(request)
    if (encoding) {
      body = await pack(body, encoding, 4)
      headers['content-encoding'] = encoding
    }
    send(request, response, meta?.status === 404 ? 404 : 200, headers, body)
  }

  async function handle(request, response) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return send(request, response, 405, { allow: 'GET, HEAD' })
    let url, path
    try {
      url = new URL(request.url, 'http://site')
      path = decodeURIComponent(url.pathname)
    } catch {
      return send(request, response, 400, { 'content-type': TYPES['.txt'] }, 'Bad request.')
    }
    if (path === '/healthz') return send(request, response, 200, { 'content-type': TYPES['.txt'], 'cache-control': 'no-store' }, 'ok')
    if (path === '/sitemap.xml' || path === '/robots.txt') return sendSearchFile(request, response, path)
    const found = files.get(path)
    if (found) return sendFile(request, response, path, found)
    // a missing built file must not be answered with a page
    if (/^\/(assets|video)\//.test(path)) return send(request, response, 404, { 'content-type': TYPES['.txt'], 'cache-control': 'no-store' }, 'Not found.')
    return sendPage(request, response, url)
  }

  return createServer((request, response) => {
    handle(request, response).catch((error) => {
      console.error(JSON.stringify({ level: 'error', path: request.url?.split('?')[0], message: error.message }))
      if (!response.headersSent) send(request, response, 500, { 'content-type': TYPES['.txt'] }, 'Something went wrong.')
      else response.destroy()
    })
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { PORT = '8080', SITE_ROOT = fileURLToPath(new URL('../dist', import.meta.url)), API_URL = '', PUBLIC_API_URL = API_URL, MEDIA_URL = '', SITE_URL = '' } = process.env
  if (!API_URL) console.warn('API_URL is not set: pages keep the details they were built with, and unknown pages answer 200.')
  const server = createSite({ root: SITE_ROOT, api: API_URL, publicApi: PUBLIC_API_URL, media: MEDIA_URL, secure: SITE_URL.startsWith('https://') })
  server.keepAliveTimeout = 310_000 // longer than the load balancer's 300 seconds
  server.listen(Number(PORT), '0.0.0.0', () => console.log(`Website on port ${PORT}`))
  for (const signal of ['SIGTERM', 'SIGINT'])
    process.on(signal, () => {
      server.close(() => process.exit(0))
      server.closeIdleConnections()
      setTimeout(() => process.exit(0), 10_000).unref()
    })
}
