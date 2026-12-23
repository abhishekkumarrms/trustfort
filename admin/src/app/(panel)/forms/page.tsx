'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { Sortable, SortableItem } from '@/components/fields/sortable'
import type { FormDetail, FormRow } from '@/components/forms/types'
import { Page } from '@/components/page'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { ErrorState, Loading, Tag } from '@/components/ui/feedback'
import { Menu, MenuItem } from '@/components/ui/menu'
import { api } from '@/lib/api'

export default function FormsPage() {
  const { can } = useAccount()
  const client = useQueryClient()
  const key = ['forms']
  const [naming, setNaming] = useState<{ copy?: FormRow } | null>(null)
  const { data, error, refetch } = useQuery({ queryKey: key, queryFn: () => api<{ items: FormRow[] }>('/forms').then((r) => r.items) })
  const order = useMutation({
    mutationFn: (rows: FormRow[]) => api('/forms/order', { method: 'PUT', body: { ids: rows.map((f) => f.id) } }),
    onMutate: (rows) => {
      client.setQueryData(key, rows)
      return data
    },
    onSuccess: () => toast('New order is live.'),
    onError: (_e, _v, before) => client.setQueryData(key, before),
  })
  return (
    <Page
      title="Form Builder"
      note="The forms on the Contact page, in the order visitors see them."
      actions={
        can('forms.edit') && (
          <Button onClick={() => setNaming({})}>
            <Plus /> New form
          </Button>
        )
      }
    >
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading rows={4} />
      ) : (
        <>
          <Sortable
            ids={data.map((f) => f.id)}
            onMove={(from, to) => {
              const next = [...data]
              next.splice(to, 0, ...next.splice(from, 1))
              order.mutate(next)
            }}
          >
            <ul className="divide-y divide-line border-y border-ink/80">
              {data.map((form) => (
                <SortableItem key={form.id} id={form.id} label={form.name} disabled={!can('forms.publish') || data.length < 2} className="flex items-center gap-2 hover:bg-mist">
                  {(handle) => (
                    <>
                      {handle}
                      <Row form={form} onCopy={() => setNaming({ copy: form })} />
                    </>
                  )}
                </SortableItem>
              ))}
            </ul>
          </Sortable>
          {can('pages.edit') && (
            <Link href="/pages/contact/guided" className="flex items-center gap-4 border-b border-line py-4 pl-10 hover:bg-mist">
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold tracking-tight">Guided Contact</span>
                <span className="block text-sm text-muted">Asks the questions of the forms above one at a time. Edit its first question here, and the rest inside each form.</span>
              </span>
            </Link>
          )}
        </>
      )}
      {naming && <NameDialog copy={naming.copy} onClose={() => setNaming(null)} />}
    </Page>
  )
}

function Row({ form, onCopy }: { form: FormRow; onCopy: () => void }) {
  const { can } = useAccount()
  const client = useQueryClient()
  const router = useRouter()
  const confirm = useConfirm()
  const remove = useMutation({
    mutationFn: () => api(`/forms/${form.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['forms'] })
      toast('Form deleted.')
    },
  })
  return (
    <>
      <Link href={`/forms/${form.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-1 py-4">
        <span className="min-w-48 flex-1">
          <span className="block text-lg font-semibold tracking-tight">{form.name}</span>
          <span className="block text-sm text-muted">
            {form.fields} {form.fields === 1 ? 'field' : 'fields'}, {form.enquiries} {form.enquiries === 1 ? 'enquiry' : 'enquiries'}
          </span>
        </span>
        {form.has_changes && form.is_live && <span className="text-sm text-muted">Unpublished changes</span>}
        <span className="w-32">
          <Tag tone={form.is_live ? 'live' : 'quiet'}>{form.is_live ? `Live, version ${form.published_version}` : form.published_version ? 'Switched off' : 'Draft'}</Tag>
        </span>
      </Link>
      <Menu
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Actions for ${form.name}`} busy={remove.isPending}>
            {!remove.isPending && <MoreHorizontal />}
          </Button>
        }
      >
        <MenuItem onSelect={() => router.push(`/forms/${form.id}`)}>{can('forms.edit') ? 'Edit' : 'View'}</MenuItem>
        {can('enquiries.manage') && <MenuItem onSelect={() => router.push(`/enquiries/${form.slug}`)}>View enquiries</MenuItem>}
        {can('forms.edit') && <MenuItem onSelect={onCopy}>Make a copy</MenuItem>}
        {can('forms.publish') && !form.enquiries && (
          <MenuItem
            danger
            onSelect={async () => {
              if (await confirm({ title: `Delete “${form.name}”?`, text: 'The form and its versions are removed for good.', action: 'Delete', danger: true })) remove.mutate()
            }}
          >
            Delete
          </MenuItem>
        )}
      </Menu>
    </>
  )
}

function NameDialog({ copy, onClose }: { copy?: FormRow; onClose: () => void }) {
  const router = useRouter()
  const client = useQueryClient()
  const [name, setName] = useState(copy ? `${copy.name} copy` : '')
  const create = useMutation({
    mutationFn: () => api<FormDetail>('/forms', { body: { name, copy_from: copy?.id } }),
    onSuccess: (form) => {
      client.invalidateQueries({ queryKey: ['forms'], exact: true })
      router.push(`/forms/${form.id}`)
    },
  })
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={copy ? 'Copy form' : 'New form'}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) create.mutate()
        }}
      >
        <TextField label="Name" autoFocus value={name} maxLength={60} help="Visitors see nothing until you publish it." onChange={(e) => setName(e.target.value)} />
        <Button type="submit" className="mt-6" busy={create.isPending} disabled={!name.trim()}>
          Create
        </Button>
      </form>
    </Dialog>
  )
}
