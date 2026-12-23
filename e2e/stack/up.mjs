// Starts the API with its worker, the admin panel and the website together. Answers on port 5299 once all are ready.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { ADMIN, API, ROOT, SITE, TMP, backendEnv } from './env.mjs'

// each in its own process group, so nothing is left running afterwards
const start = (command, args, cwd, env) => spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'], detached: true })
const children = [
  start(`${ROOT}e2e/stack/api.sh`, [], ROOT, backendEnv),
  start('node_modules/.bin/next', ['start', '--port', '3200'], `${ROOT}admin`, { NEXT_DIST_DIR: '.next-e2e', NEXT_TELEMETRY_DISABLED: '1' }),
  // the website server, as in production
  start('node', ['server/server.mjs'], ROOT, { PORT: '5200', SITE_ROOT: `${TMP}/site`, API_URL: API, SITE_URL: SITE }),
]
const stop = () => {
  for (const child of children)
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {
      // already stopped
    }
  process.exit()
}
process.on('SIGTERM', stop)
process.on('SIGINT', stop)

const ready = async (url) => {
  for (;;) {
    if (await fetch(url).then((r) => r.ok, () => false)) return
    await new Promise((r) => setTimeout(r, 250))
  }
}
await Promise.all([`${API}/health`, `${ADMIN}/login`, SITE].map(ready))
createServer((_, response) => response.end('ready')).listen(5299, '127.0.0.1')
