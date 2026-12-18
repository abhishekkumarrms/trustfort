import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/urbanist/300.css'
import '@fontsource/urbanist/400.css'
import '@fontsource/urbanist/500.css'
import '@fontsource/urbanist/600.css'
import '@fontsource/urbanist/700.css'
import '@fontsource/urbanist/800.css'
// Roboto only for the "One partner" section's tagline and paragraph (as on the deployed site)
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/600.css'
import './index.css'
// cursor css
// import "./components/expressive_cursor/global_cursor.css"
import '@/lib/gsap'
import { App } from './App'
import { installPagePrefetch } from '@/router/prefetch'

// download the other pages in the background so clicks open them instantly
installPagePrefetch()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
