'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, LogOut, Menu as MenuIcon, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { NAV } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { useAccount } from './account'

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === path // closes by itself when the page changes

  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpenAt(null)
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-white px-5 lg:hidden">
        <Link href="/">
          <img src="/logo.svg" alt="TrustFort Admin" className="h-6" />
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpenAt(open ? null : path)}
          className="-mr-2 grid size-10 place-items-center"
        >
          {open ? <X className="size-5" /> : <MenuIcon className="size-5" />}
        </button>
      </header>
      <aside
        id="menu"
        className={cn(
          'fixed inset-x-0 top-14 bottom-0 z-40 flex flex-col overflow-y-auto overscroll-contain border-line bg-white px-5 pb-6 lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:pt-7',
          !open && 'max-lg:hidden',
        )}
      >
        <Link href="/" className="mb-7 hidden self-start lg:block">
          <img src="/logo.svg" alt="TrustFort Admin" className="h-7" />
        </Link>
        <Navigation path={path} />
        <AccountLinks />
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 outline-none">
        {children}
      </main>
    </div>
  )
}

function Navigation({ path }: { path: string }) {
  const { can } = useAccount()
  // the closest match only, so a page inside a section does not light up both
  const within = (href: string) => path === href || (href !== '/' && path.startsWith(`${href}/`))
  const current = NAV.flatMap((g) => g.items.map((i) => i.href)).filter(within).sort((a, b) => b.length - a.length)[0]
  return (
    <nav aria-label="Main" className="flex-1 space-y-6 py-4 lg:py-0">
      {NAV.map(({ title, items }) => {
        const allowed = items.filter((i) => !i.needs.length || can(...i.needs))
        if (!allowed.length) return null
        return (
          <div key={title}>
            {title && <p className="mb-1.5 text-xs font-semibold text-muted">{title}</p>}
            <ul>
              {allowed.map((item) => {
                const active = item.href === current
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative -ml-5 flex h-8 items-center pl-5 font-medium transition-colors',
                        'before:absolute before:left-0 before:h-5 before:w-0.5 before:origin-center before:bg-brand before:transition-transform before:duration-300 before:ease-site',
                        active ? 'font-bold text-ink' : 'text-ink/65 before:scale-y-0 hover:text-ink hover:before:scale-y-50',
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function AccountLinks() {
  const { user, site_url } = useAccount()
  const client = useQueryClient()
  const router = useRouter()
  const signOut = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      client.clear()
      router.replace('/login')
    },
  })
  return (
    <div className="mt-8 border-t border-line pt-4 text-sm">
      <a href={site_url} target="_blank" rel="noreferrer" className="flex h-8 items-center gap-2 font-medium hover:text-brand">
        View website <ExternalLink className="size-3.5" aria-hidden />
      </a>
      <Link href="/password" className="mt-2 block hover:text-brand">
        <span className="block truncate font-semibold">{user.name}</span>
        <span className="block text-muted">{user.role.name}</span>
      </Link>
      <button
        type="button"
        onClick={() => signOut.mutate()}
        disabled={signOut.isPending}
        className="mt-2 flex h-8 items-center gap-2 font-medium hover:text-brand"
      >
        <LogOut className="size-3.5" aria-hidden /> Sign out
      </button>
    </div>
  )
}
