'use client'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { useAccount } from '@/components/account'
import { Page } from '@/components/page'
import { ErrorState, Loading } from '@/components/ui/feedback'
import { api } from '@/lib/api'
import { formatAgo, formatBytes } from '@/lib/utils'

interface Dashboard {
  figures: Record<string, number>
  activity: { id: string; user: string; summary: string; created_at: string }[]
  enquiries: { id: string; name: string; kind_label: string; status: string; created_at: string }[]
  storage: Record<'image' | 'video' | 'document', { files: number; bytes: number }> | null
}

const FIGURES: [string, string, string | null][] = [
  ['new_enquiries', 'New enquiries', '/enquiries/project'],
  ['published', 'Published items', null],
  ['drafts', 'Drafts', null],
  ['sections_changed', 'Page sections with unpublished changes', '/pages/home'],
  ['projects', 'Projects', '/content/projects'],
  ['articles', 'Articles', '/content/articles'],
  ['own_articles', 'Your articles', '/content/articles'],
  ['client_logos', 'Client logos', '/content/clients'],
]
const ACTIONS: [string, string, string[]][] = [
  ['Change the homepage video', '/pages/home/hero', ['pages.edit']],
  ['Edit the photo carousel', '/pages/home/photo-carousel', ['pages.edit']],
  ['Manage client logos', '/pages/home/client-logos', ['pages.edit']],
  ['Write an article', '/content/articles/new', ['articles.write', 'articles.edit']],
  ['Add a project', '/content/projects/new', ['catalog.edit']],
]

export default function DashboardPage() {
  const { user, can } = useAccount()
  const { data, error, refetch } = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard'), staleTime: 0 })
  const actions = ACTIONS.filter(([, , needs]) => can(...needs))
  return (
    <Page title="Dashboard" note={`Signed in as ${user.name}`}>
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="space-y-14">
          <dl className="grid grid-cols-2 border-t border-ink/80 sm:grid-cols-3 lg:grid-cols-4">
            {FIGURES.filter(([key]) => key in data.figures).map(([key, label, href]) => {
              const body = (
                <>
                  <dd className="text-5xl font-semibold tracking-[-0.04em] tabular-nums">{data.figures[key]}</dd>
                  <dt className="mt-2 text-sm text-muted group-hover:text-ink">{label}</dt>
                </>
              )
              const cell = 'group flex h-full flex-col border-b border-line py-6 pr-4'
              return href ? (
                <Link key={key} href={href} className={cell}>
                  {body}
                </Link>
              ) : (
                <div key={key} className={cell}>
                  {body}
                </div>
              )
            })}
          </dl>
          <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
            {actions.length > 0 && (
              <Block title="Quick actions">
                {actions.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="group flex items-center justify-between py-3.5 font-semibold hover:text-brand">
                      {label}
                      <ArrowUpRight className="size-4 transition-transform duration-300 ease-site group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </Block>
            )}
            {can('enquiries.manage') && (
              <Block title="Recent enquiries" empty="No enquiries yet.">
                {data.enquiries.map((e) => (
                  <li key={e.id}>
                    <Link href={`/enquiries/${e.id}`} className="flex items-baseline justify-between gap-4 py-3.5 hover:text-brand">
                      <span className="min-w-0 truncate font-semibold">{e.name}</span>
                      <span className="shrink-0 text-sm text-muted">
                        {e.kind_label}, {formatAgo(e.created_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </Block>
            )}
            {can('logs.view') && (
              <Block title="Recent activity" empty="Nothing yet.">
                {data.activity.map((a) => (
                  <li key={a.id} className="flex items-baseline justify-between gap-4 py-3">
                    <span className="min-w-0">
                      <span className="font-semibold">{a.user || 'System'}</span> {a.summary}
                    </span>
                    <span className="shrink-0 text-sm text-muted">{formatAgo(a.created_at)}</span>
                  </li>
                ))}
              </Block>
            )}
            {data.storage && (
              <Block title="Storage">
                {(
                  [
                    ['Images', 'image'],
                    ['Videos', 'video'],
                    ['Documents', 'document'],
                  ] as const
                ).map(([label, kind]) => (
                  <li key={kind}>
                    <Link href={`/media/${kind}`} className="flex items-baseline justify-between gap-4 py-3.5 hover:text-brand">
                      <span className="font-semibold">{label}</span>
                      <span className="text-sm text-muted">
                        {data.storage![kind].files} files, {formatBytes(data.storage![kind].bytes)}
                      </span>
                    </Link>
                  </li>
                ))}
              </Block>
            )}
          </div>
        </div>
      )}
    </Page>
  )
}

function Block({ title, empty, children }: { title: string; empty?: string; children: ReactNode[] }) {
  return (
    <section>
      <h2 className="border-b border-ink/80 pb-3 text-2xl">{title}</h2>
      {children.length ? <ul className="divide-y divide-line border-b border-line">{children}</ul> : <p className="py-4 text-muted">{empty}</p>}
    </section>
  )
}
