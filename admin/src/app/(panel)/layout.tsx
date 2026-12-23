import type { ReactNode } from 'react'
import { AccountProvider } from '@/components/account'
import { Shell } from '@/components/shell'

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <AccountProvider>
      <Shell>{children}</Shell>
    </AccountProvider>
  )
}
