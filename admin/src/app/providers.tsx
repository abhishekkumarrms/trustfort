'use client'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Toaster, toast } from 'sonner'
import { ConfirmProvider } from '@/components/confirm'
import { ApiError } from '@/lib/api'

function makeClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        retry: (count, e) => count < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500),
      },
    },
    // a session that ended mid-work sends the person back to sign in
    queryCache: new QueryCache({ onError: (e, q) => q.queryKey[0] !== 'account' && expired(e) }),
    mutationCache: new MutationCache({
      onError: (e, _v, _c, mutation) => {
        if (expired(e) || mutation.meta?.quiet) return
        toast.error(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
      },
    }),
  })
  const expired = (e: unknown) => {
    if (!(e instanceof ApiError) || (e.status !== 401 && e.code !== 'csrf')) return false
    client.invalidateQueries({ queryKey: ['account'] })
    if (e.code === 'csrf') toast.error(e.message)
    return true
  }
  return client
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient)
  return (
    <QueryClientProvider client={client}>
      <ConfirmProvider>{children}</ConfirmProvider>
      <Toaster
        position="bottom-center"
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: 'flex w-full items-center gap-3 rounded-md bg-night px-5 py-3.5 text-sm font-medium text-white shadow-xl [&_svg]:size-4',
            error: 'bg-brand!',
          },
        }}
      />
    </QueryClientProvider>
  )
}
