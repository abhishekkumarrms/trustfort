import type { NextConfig } from 'next'
import { fileURLToPath } from 'node:url'

const api = new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8100').origin
const media = process.env.NEXT_PUBLIC_MEDIA_URL ? ` ${new URL(process.env.NEXT_PUBLIC_MEDIA_URL).origin}` : ''
const dev = process.env.NODE_ENV === 'development'

const csp = [
  "default-src 'self'",
  // Next.js places its page data in inline scripts
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${api}${media}`,
  `media-src 'self' blob: ${api}${media}`,
  "font-src 'self'",
  `connect-src 'self' ${api}${dev ? ' ws:' : ''}`,
  'frame-src https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

const config: NextConfig = {
  output: 'standalone',
  // the end-to-end tests keep their own build beside the normal one
  distDir: process.env.NEXT_DIST_DIR || '.next',
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'same-origin' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
}

export default config
