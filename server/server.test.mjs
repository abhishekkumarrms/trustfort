import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, request as rawRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { createSite, readRange } from './server.mjs'

const listen = (server) => new Promise((done) => server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)))
const root = mkdtempSync(join(tmpdir(), 'site-'))
let api, site, offline, at, down

before(async () => {
  writeFileSync(join(root, 'index.html'), readFileSync(new URL('../index.html', import.meta.url)))
  for (const dir of ['assets', 'video']) mkdirSync(join(root, dir))
  writeFileSync(join(root, 'assets/app-abc.js'), 'x'.repeat(5000))
  writeFileSync(join(root, 'video/film.mp4'), '0123456789')
  writeFileSync(join(root, '.env'), 'private')
  api = createServer((req, res) => {
    const url = new URL(req.url, 'http://api')
    if (url.pathname.endsWith('/sitemap.xml')) return res.writeHead(200, { 'content-type': 'application/xml' }).end('<urlset/>')
    if (!url.pathname.endsWith('/meta')) return res.writeHead(500).end()
    const path = url.searchParams.get('path')
    const meta = { status: path === '/gone' ? 404 : 200, title: 'A "title" </title><script>$&', description: 'About <us>', type: 'website', site_name: 'TrustFort', canonical: `https://site.test${path}`, noindex: false, image: { url: 'https://media.test/a.jpg', alt: '' }, jsonld: [{ name: '</script>' }] }
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(path === '/old' ? { redirect: '/new', status: 301 } : meta))
  })
  const address = await listen(api)
  site = createSite({ root, api: address, publicApi: 'https://api.test', media: 'https://media.test', secure: true })
  offline = createSite({ root, api: 'http://127.0.0.1:1' })
  ;[at, down] = await Promise.all([listen(site), listen(offline)])
})
after(() => {
  for (const server of [api, site, offline]) {
    server.close()
    server.closeAllConnections()
  }
  rmSync(root, { recursive: true })
})

test('a page carries its own details, safely escaped', async () => {
  const response = await fetch(`${at}/about`)
  const html = await response.text()
  assert.equal(response.status, 200)
  assert.match(html, /<title>A &quot;title&quot; &lt;\/title&gt;&lt;script&gt;\$&amp;<\/title>/)
  assert.match(html, /property="og:image" content="https:\/\/media.test\/a.jpg"/)
  assert.match(html, /name="twitter:description" content="About &lt;us&gt;"/)
  assert.match(html, /<link rel="canonical" href="https:\/\/site.test\/about">/)
  assert.ok(!html.includes('og:image:width') && !html.includes('%SITE_URL%/og-image.png'))
  assert.ok(html.includes('\\u003c/script>') && html.split('<title>').length === 2)
  assert.match(response.headers.get('content-security-policy'), /connect-src 'self' https:\/\/api.test;/)
  assert.ok(response.headers.get('strict-transport-security'))
  assert.match(response.headers.get('cache-control'), /must-revalidate/)
})

test('missing pages, redirects and previews', async () => {
  assert.equal((await fetch(`${at}/gone`)).status, 404)
  const moved = await fetch(`${at}/old`, { redirect: 'manual' })
  assert.deepEqual([moved.status, moved.headers.get('location')], [301, '/new'])
  const preview = await fetch(`${at}/?preview=token`)
  assert.equal(preview.headers.get('cache-control'), 'no-store')
  assert.match(await preview.text(), /content="noindex"/)
})

test('pages are served as built when the API is down', async () => {
  const page = await fetch(`${down}/about`)
  assert.equal(page.status, 200)
  assert.match(await page.text(), /<title>TrustFort/)
  assert.equal((await fetch(`${down}/robots.txt`)).status, 200)
  assert.equal((await fetch(`${down}/sitemap.xml`)).status, 503)
  assert.equal((await fetch(`${down}/healthz`)).status, 200)
})

test('files: cache times, compression, ranges and missing files', async () => {
  const script = await fetch(`${at}/assets/app-abc.js`, { headers: { 'accept-encoding': 'gzip, br' } })
  assert.match(script.headers.get('cache-control'), /immutable/)
  assert.equal(script.headers.get('content-encoding'), 'br')
  assert.equal((await script.text()).length, 5000)
  const again = await fetch(`${at}/assets/app-abc.js`, { headers: { 'if-none-match': script.headers.get('etag') } })
  assert.equal(again.status, 304)
  const part = await fetch(`${at}/video/film.mp4`, { headers: { range: 'bytes=2-4' } })
  assert.deepEqual([part.status, part.headers.get('content-range'), await part.text()], [206, 'bytes 2-4/10', '234'])
  assert.equal((await fetch(`${at}/video/film.mp4`, { headers: { range: 'bytes=50-' } })).status, 416)
  const missing = await fetch(`${at}/assets/old-hash.js`)
  assert.deepEqual([missing.status, missing.headers.get('content-type')], [404, 'text/plain; charset=utf-8'])
  assert.deepEqual([readRange('bytes=-3', 10), readRange('bytes=5-', 10), readRange('items=1', 10)], [[7, 9], [5, 9], null])
})

test('nothing outside the built files can be read', async () => {
  // fetch tidies paths, so these are sent as they are
  const raw = (path) => new Promise((done, fail) => rawRequest(`${at}`, { path }, (r) => { let b = ''; r.on('data', (d) => (b += d)).on('end', () => done(b)) }).on('error', fail).end())
  for (const path of ['/.env', '/../server.mjs', '/%2e%2e/%2e%2e/etc/passwd', '/assets/..%2f.env']) {
    const body = await raw(path)
    assert.ok(!body.includes('private') && !body.includes('root:'), path)
  }
  assert.equal((await fetch(`${at}/%E0%A4%A`)).status, 400)
  assert.equal((await fetch(`${at}/`, { method: 'POST' })).status, 405)
})
