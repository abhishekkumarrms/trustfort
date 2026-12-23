'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { Page } from '@/components/page'
import { Frame, TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { ErrorState, Loading, Tag } from '@/components/ui/feedback'
import { Select } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'
import { formatAgo } from '@/lib/utils'

interface User {
  id: string
  name: string
  email: string
  role: { key: string; name: string }
  is_active: boolean
  last_login_at: string | null
}
interface Roles {
  items: { key: string; name: string }[]
}

export default function UsersPage() {
  const { data, error, refetch } = useQuery({ queryKey: ['users'], queryFn: () => api<{ items: User[] }>('/users') })
  const [open, setOpen] = useState<User | 'new' | null>(null)
  return (
    <Page
      title="Users"
      actions={
        <Button onClick={() => setOpen('new')}>
          <Plus /> New user
        </Button>
      }
    >
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : (
        <ul className="divide-y divide-line border-y border-ink/80">
          {data.items.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => setOpen(u)} className="flex w-full flex-wrap items-center gap-x-6 gap-y-1 px-1 py-4 text-left hover:bg-mist">
                <span className="min-w-48 flex-1 max-sm:w-full max-sm:flex-none">
                  <span className="block text-lg font-semibold tracking-tight">{u.name}</span>
                  <span className="block text-sm text-muted">{u.email}</span>
                </span>
                <span className="font-medium sm:w-36">{u.role.name}</span>
                <span className="sm:w-24">
                  <Tag tone={u.is_active ? 'live' : 'quiet'}>{u.is_active ? 'Active' : 'No access'}</Tag>
                </span>
                <span className="text-sm text-muted sm:w-32 sm:text-right">{u.last_login_at ? formatAgo(u.last_login_at) : 'Not signed in yet'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <UserDialog user={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </Page>
  )
}

const schema = (isNew: boolean) =>
  z.object({
    name: z.string().trim().min(1, 'Enter a name.'),
    email: z.email('Enter a valid email address.'),
    role: z.string().min(1, 'Choose a role.'),
    password: z.string().refine((v) => (v ? v.length >= 12 : !isNew), 'Use at least 12 characters.'),
  })

function UserDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const id = useId()
  const me = useAccount().user
  const client = useQueryClient()
  const confirm = useConfirm()
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<Roles>('/roles') })
  const form = useForm({
    resolver: zodResolver(schema(!user)),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', role: user?.role.key ?? '', password: '' },
  })
  const save = useMutation({
    mutationFn: (body: object) => (user ? api(`/users/${user.id}`, { method: 'PATCH', body }) : api('/users', { body })),
    meta: { quiet: true },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['users'] })
      client.invalidateQueries({ queryKey: ['account'] })
      toast(user ? 'Saved.' : 'User added.')
      onClose()
    },
    onError: (e) => {
      const fields = e instanceof ApiError ? Object.entries(e.fields) : []
      for (const [name, message] of fields) form.setError(name as 'email', { message })
      if (!fields.length) toast.error(e.message)
    },
  })
  const { errors } = form.formState
  const role = useWatch({ control: form.control, name: 'role' })
  const self = user?.id === me.id
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={user ? user.name : 'New user'}>
      <form noValidate className="space-y-5" onSubmit={form.handleSubmit(({ password, ...rest }) => save.mutate(password ? { ...rest, password } : rest))}>
        <TextField label="Name" autoComplete="off" error={errors.name?.message} {...form.register('name')} />
        <TextField label="Email" type="email" autoComplete="off" error={errors.email?.message} {...form.register('email')} />
        <Frame id={id} label="Role" error={errors.role?.message} help={self ? 'You cannot change your own role.' : undefined}>
          <Select id={id} aria-describedby={`${id}-note`} disabled={self || !roles.data} {...form.register('role')} value={role}>
            <option value="">Choose a role</option>
            {roles.data?.items.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name}
              </option>
            ))}
          </Select>
        </Frame>
        <TextField
          label={user ? 'New password' : 'First password'}
          type="password"
          autoComplete="new-password"
          help={user ? 'Leave empty to keep the current one.' : 'At least 12 characters. They choose their own when they sign in.'}
          error={errors.password?.message}
          {...form.register('password')}
        />
        <div className="flex justify-between gap-3 pt-2">
          {user && !self ? (
            <Button
              variant="ghost"
              className="-ml-5 text-brand"
              disabled={save.isPending}
              onClick={async () => {
                if (!user.is_active || (await confirm({ title: `Remove access for ${user.name}?`, text: 'They are signed out at once. You can give access back later.', action: 'Remove access', danger: true })))
                  save.mutate({ is_active: !user.is_active })
              }}
            >
              {user.is_active ? 'Remove access' : 'Give access back'}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" busy={save.isPending}>
            {user ? 'Save' : 'Add user'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
