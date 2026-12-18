import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Link previews (WhatsApp, LinkedIn, X) only accept absolute image URLs, so index.html uses
 * %SITE_URL% and this fills it in at build time (SITE_URL env, else https://trustfort.pages.dev).
 * On Cloudflare Pages, functions/_middleware.js then swaps it for the domain the page is opened on
 * (trustfort.in, trustfort.d.cosmolith.in, trustfort.pages.dev).
 */
function siteUrl(): Plugin {
  const url = (process.env.SITE_URL || 'https://trustfort.pages.dev').replace(/\/+$/, '')
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', url),
  }
}

// https://vite.dev/config/
export default defineConfig({
  server:{
    host:true
  },
  plugins: [react(), siteUrl()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
