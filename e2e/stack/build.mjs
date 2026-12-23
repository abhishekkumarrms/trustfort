// Builds the website and the admin panel against the test API, and prepares the starting content and the files the tests upload.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { API, ROOT, TMP, backendEnv } from './env.mjs'

const run = (command, args, cwd, env = {}) =>
  new Promise((done, fail) => {
    let log = ''
    const child = spawn(command, args, { cwd, env: { ...process.env, ...env } })
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => (log += d))
    child.on('close', (code) => (code ? fail(new Error(`${command} ${args.join(' ')}\n${log}`)) : done()))
  })

const files = `${TMP}/files`
rmSync(files, { recursive: true, force: true })
mkdirSync(files, { recursive: true })

const photo = (i) => run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `testsrc2=s=1600x900:d=1,hue=h=${i * 70}`, '-frames:v', '1', `${files}/photo-${i}.jpg`], ROOT)
for (const name of ['Aster', 'Birch', 'Cedar'])
  writeFileSync(
    `${files}/${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="40" viewBox="0 0 160 40" onload="alert(1)"><script>alert(1)</script><rect width="160" height="40" fill="#e01e37"/><text x="20" y="27" font-size="22" fill="#fff">${name}</text></svg>`,
  )
writeFileSync(`${files}/cv.pdf`, '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')

// the starting content, including its processed pictures and video
const base = { ...backendEnv, TF_DATABASE_URL: `${backendEnv.TF_DATABASE_URL}_base`, TF_LOCAL_STORAGE_DIR: `${TMP}/storage_base` }

await Promise.all([
  run(`${ROOT}e2e/stack/seed.sh`, [], ROOT, base),
  ...[1, 2, 3, 4, 5].map(photo),
  run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=25:d=4', '-pix_fmt', 'yuv420p', `${files}/film.mp4`], ROOT),
  run('npx', ['vite', 'build', '--outDir', `${TMP}/site`, '--emptyOutDir', '--logLevel', 'warn'], ROOT, { VITE_API_URL: API }),
  run('npx', ['next', 'build'], `${ROOT}admin`, { NEXT_PUBLIC_API_URL: API, NEXT_DIST_DIR: '.next-e2e', NEXT_TELEMETRY_DISABLED: '1' }),
])
console.log('Built the website and the admin panel for testing.')
