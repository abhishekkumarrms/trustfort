'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useLeaveGuard } from '@/components/editor'
import { Sortable, SortableItem } from '@/components/fields/sortable'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { ErrorState, Loading } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'

interface Item {
  id: string
  label: string
  url: string
  is_visible: boolean
}
interface MenuData {
  key: string
  name: string
  items: Item[]
}

export default function NavigationPage() {
  const { data, error, refetch } = useQuery({ queryKey: ['navigation'], queryFn: () => api<{ items: MenuData[] }>('/navigation'), gcTime: 0, refetchOnWindowFocus: false })
  return (
    <Page title="Navigation">
      {error ? <ErrorState error={error} retry={() => refetch()} /> : !data ? <Loading /> : <div className="max-w-3xl space-y-16">{data.items.map((menu) => <MenuEditor key={menu.key} initial={menu} />)}</div>}
    </Page>
  )
}

function MenuEditor({ initial }: { initial: MenuData }) {
  const client = useQueryClient()
  const [items, setItems] = useState(initial.items)
  const [saved, setSaved] = useState(initial.items)
  const dirty = JSON.stringify(items) !== JSON.stringify(saved)
  useLeaveGuard(dirty)
  const save = useMutation({
    mutationFn: () => api<MenuData>(`/navigation/${initial.key}`, { method: 'PUT', body: { items: items.map(({ label, url, is_visible }) => ({ label, url, is_visible })) } }),
    onSuccess: (next) => {
      setItems(next.items)
      setSaved(next.items)
      client.setQueryData<{ items: MenuData[] }>(['navigation'], (all) => all && { items: all.items.map((m) => (m.key === next.key ? next : m)) })
      toast('Changes are live.')
    },
  })
  const errors = save.error instanceof ApiError ? save.error.fields : {}
  const change = (id: string, part: Partial<Item>) => setItems(items.map((i) => (i.id === id ? { ...i, ...part } : i)))

  return (
    <section>
      <h2 className="border-b border-ink/80 pb-3 text-2xl">{initial.name}</h2>
      <Sortable
        ids={items.map((i) => i.id)}
        onMove={(from, to) => {
          const next = [...items]
          next.splice(to, 0, ...next.splice(from, 1))
          setItems(next)
        }}
      >
        <ol className="divide-y divide-line">
          {items.map((item, i) => {
            const problem = errors[`items.${i}.label`] ?? errors[`items.${i}.url`]
            return (
              <SortableItem key={item.id} id={item.id} label={item.label || `link ${i + 1}`} className="py-3">
                {(handle) => (
                  <>
                    <div className="flex items-center gap-2">
                      {handle}
                      <div className="grid flex-1 gap-2 sm:grid-cols-2">
                        <Input aria-label="Label" placeholder="Label" value={item.label} aria-invalid={Boolean(errors[`items.${i}.label`])} onChange={(e) => change(item.id, { label: e.target.value })} />
                        <Input aria-label="Address" placeholder="/about" value={item.url} aria-invalid={Boolean(errors[`items.${i}.url`])} onChange={(e) => change(item.id, { url: e.target.value })} />
                      </div>
                      <Switch aria-label={`Show ${item.label}`} checked={item.is_visible} onCheckedChange={(is_visible) => change(item.id, { is_visible })} />
                      <Button variant="ghost" size="icon" aria-label={`Remove ${item.label}`} onClick={() => setItems(items.filter((x) => x.id !== item.id))}>
                        <X />
                      </Button>
                    </div>
                    {problem && (
                      <p role="alert" className="mt-1.5 ml-10 text-sm font-medium text-brand">
                        {problem}
                      </p>
                    )}
                  </>
                )}
              </SortableItem>
            )
          })}
        </ol>
      </Sortable>
      <div className="mt-4 flex justify-between gap-3">
        <Button variant="outline" size="sm" disabled={items.length >= 12} onClick={() => setItems([...items, { id: crypto.randomUUID(), label: '', url: '', is_visible: true }])}>
          <Plus /> Add link
        </Button>
        <Button size="sm" busy={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
          Save and publish
        </Button>
      </div>
    </section>
  )
}
