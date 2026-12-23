'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, type ReactNode } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'
import { buildSchema } from '@/lib/schema'
import type { Data, FieldDef } from '@/lib/types'
import { formatDate } from '@/lib/utils'
import { useConfirm } from './confirm'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'
import { ErrorState, Loading } from './ui/feedback'

export function useEditorForm(fields: FieldDef[], data: Data) {
  const draft = useMemo(() => buildSchema(fields, false), [fields])
  const strict = useMemo(() => buildSchema(fields, true), [fields])
  const form = useForm<Data>({ defaultValues: data, resolver: zodResolver(draft), shouldFocusError: false })

  const show = (problems: [string, string][], message: string) => {
    for (const [path, text] of problems) form.setError(path, { type: 'check', message: text })
    toast.error(message)
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('main [aria-invalid="true"], main [role="alert"]')
      first?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      if (first?.matches('input, textarea, select')) first.focus({ preventScroll: true })
    })
  }

  return {
    form,
    /** Runs the checks here first. True when the content can be sent. */
    check(publish: boolean) {
      form.clearErrors()
      const result = (publish ? strict : draft).safeParse(form.getValues())
      if (result.success) return true
      const seen = new Map<string, string>()
      for (const issue of result.error.issues) {
        const path = issue.path.join('.')
        if (!seen.has(path)) seen.set(path, issue.message)
      }
      show([...seen], publish ? 'Complete the highlighted fields before publishing.' : 'Check the highlighted fields.')
      return false
    },
    /** Places the server's messages beside their fields. */
    showError(error: unknown) {
      if (error instanceof ApiError && error.status !== 401) show(Object.entries(error.fields), error.message)
      else if (!(error instanceof ApiError)) toast.error('Something went wrong. Please try again.')
    },
  }
}

export type EditorForm = UseFormReturn<Data>

/** Warns before unsaved work is lost, by closing the tab or following a link. */
export function useLeaveGuard(dirty: boolean) {
  const confirm = useConfirm()
  const router = useRouter()
  useEffect(() => {
    if (!dirty) return
    const unload = (e: BeforeUnloadEvent) => e.preventDefault()
    const click = async (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a')
      if (!link || link.target === '_blank' || e.metaKey || e.ctrlKey || link.origin !== location.origin) return
      e.preventDefault()
      e.stopPropagation()
      if (await confirm({ title: 'Leave without saving?', text: 'Your changes will be lost.', action: 'Leave', danger: true })) router.push(link.pathname + link.search)
    }
    addEventListener('beforeunload', unload)
    document.addEventListener('click', click, true)
    return () => {
      removeEventListener('beforeunload', unload)
      document.removeEventListener('click', click, true)
    }
  }, [dirty, confirm, router])
}

/** Opens the website with unpublished changes. The tab opens first, so it is not blocked as a pop-up. */
export async function openPreview(path: string) {
  const tab = window.open('about:blank', '_blank')
  try {
    const { token, site_url } = await api<{ token: string; site_url: string }>('/auth/preview-token', { method: 'POST' })
    const url = `${site_url}${path}${path.includes('?') ? '&' : '?'}preview=${encodeURIComponent(token)}`
    if (tab) {
      tab.opener = null
      tab.location.href = url
    } else toast.error('Allow pop-ups to open the preview.')
  } catch (e) {
    tab?.close()
    throw e
  }
}

/** Page title, state and actions, kept in view while the form scrolls. */
export function EditorBar({ state, children }: { state: ReactNode; children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:left-[15.5rem]">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">{state}</div>
        <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between max-sm:gap-1.5 max-sm:[&_button]:px-3">{children}</div>
      </div>
    </div>
  )
}

interface RevisionsProps {
  path: string
  open: boolean
  onClose: () => void
  onRestored: (next: never) => void
  /** Set when the address to restore a version is not the usual one. */
  restoreWith?: (id: string) => Promise<never>
}

export function Revisions({ path, open, onClose, onRestored, restoreWith }: RevisionsProps) {
  const { data, error, refetch } = useQuery({
    queryKey: ['revisions', path],
    queryFn: () => api<{ items: { id: string; created_at: string; user: string; version?: number }[] }>(`${path}/revisions`),
    enabled: open,
    staleTime: 0,
  })
  const restore = useMutation({
    mutationFn: (id: string) => restoreWith?.(id) ?? api<never>(`${path}/revisions/${id}/restore`, { method: 'POST' }),
    onSuccess: (next) => {
      onRestored(next)
      onClose()
    },
  })
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()} side title="Published versions">
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : !data.items.length ? (
        <p className="text-muted">Nothing has been published yet.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.items.map((r, i) => (
            <li key={r.id} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-semibold">{r.version ? `Version ${r.version}, ${formatDate(r.created_at)}` : formatDate(r.created_at)}</p>
                <p className="text-sm text-muted">
                  {r.user || 'TrustFort'}
                  {i === 0 && ', latest'}
                </p>
              </div>
              <Button variant="outline" size="sm" busy={restore.isPending && restore.variables === r.id} disabled={restore.isPending} onClick={() => restore.mutate(r.id)}>
                Restore
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
