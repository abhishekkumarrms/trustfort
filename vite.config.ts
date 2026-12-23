import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Link previews (WhatsApp, LinkedIn, X) only accept absolute image URLs, so index.html uses
 * %SITE_URL% and this fills it in at build time from the SITE_URL variable.
 */
function siteUrl(): Plugin {
  const url = (process.env.SITE_URL || 'https://trustfort.in').replace(/\/+$/, '')
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', url),
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), siteUrl()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
