'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { api, ApiError, keepToken } from '@/lib/api'
import type { Account } from '@/lib/types'
import { ErrorState } from './ui/feedback'

const Context = createContext<Account | null>(null)

export function useAccount() {
  const account = useContext(Context)
  if (!account) throw new Error('useAccount needs a signed-in page')
  return { ...account, can: (...codes: string[]) => codes.some((c) => account.permissions.includes(c)) }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const path = usePathname()
  const client = useQueryClient()
  const { data, error, refetch } = useQuery({
    queryKey: ['account'],
    queryFn: () => api<Account>('/auth/me').then(keepToken),
    staleTime: 60_000,
    retry: (count, e) => count < 2 && !(e instanceof ApiError && e.status === 401),
  })
  const signedOut = error instanceof ApiError && error.status === 401
  const mustChange = data?.user.must_change_password

  useEffect(() => {
    if (signedOut) {
      client.clear()
      router.replace(`/login?next=${encodeURIComponent(path)}`)
    } else if (mustChange) router.replace('/password')
  }, [signedOut, mustChange, router, path, client])

  if (error && !signedOut) return <div className="mx-auto max-w-2xl p-8"><ErrorState error={error} retry={() => refetch()} /></div>
  if (!data || signedOut || mustChange) return <div role="status" aria-label="Loading" className="min-h-dvh bg-white" />
  return <Context.Provider value={data}>{children}</Context.Provider>
}
