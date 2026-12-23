import { RouterProvider } from 'react-router'
import { router } from '@/router'
import { SmoothScrollProvider } from '@/providers/SmoothScrollProvider'

export function App() {
  return (
    <SmoothScrollProvider>
      <RouterProvider router={router} />
    </SmoothScrollProvider>
  )
}
