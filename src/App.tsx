import { RouterProvider } from 'react-router'
import { router } from '@/router'
import { SmoothScrollProvider } from '@/providers/SmoothScrollProvider'
// Expressive Cursor Import
import { CursorProvider } from './components/expressive_cursor/CursorContext'
import GlobalCursor from './components/expressive_cursor/GlobalCursor'

export function App() {
  return (
    <CursorProvider>
      <GlobalCursor/>
    <SmoothScrollProvider>
      <RouterProvider router={router} />
    </SmoothScrollProvider>
    </CursorProvider>
  )
}
