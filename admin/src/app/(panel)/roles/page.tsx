'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Fragment, useState } from 'react'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useLeaveGuard } from '@/components/editor'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { ErrorState, Loading } from '@/components/ui/feedback'
import { api } from '@/lib/api'

interface Roles {
  permissions: { code: string; label: string; area: string }[]
  items: { key: string; name: string; users: number; locked: boolean; permissions: string[] }[]
}

export default function RolesPage() {
  const { user } = useAccount()
  const client = useQueryClient()
  const { data, error, refetch } = useQuery({ queryKey: ['roles'], queryFn: () => api<Roles>('/roles') })
  const [changes, setChanges] = useState<Record<string, string[]>>({})
  const editable = user.role.key === 'super_admin'
  const dirty = Object.keys(changes).length > 0
  useLeaveGuard(dirty)
  const save = useMutation({
    mutationFn: async () => {
      let last: Roles | undefined
      for (const [key, permissions] of Object.entries(changes)) last = await api<Roles>(`/roles/${key}`, { method: 'PUT', body: { permissions } })
      return last!
    },
    onSuccess: (next) => {
      client.setQueryData(['roles'], next)
      setChanges({})
      toast('Permissions saved.')
    },
    onError: () => refetch(),
  })
  const areas = [...new Set(data?.permissions.map((p) => p.area))]
  return (
    <Page
      title="Roles"
      wide
      note={editable ? 'Changes apply to everyone with the role straight away.' : 'Only a Super Admin can change these.'}
      actions={
        editable && (
          <Button busy={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
            Save permissions
          </Button>
        )
      }
    >
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-ink/80 align-bottom">
                <th scope="col" className="sticky left-0 bg-white py-3 pr-4">
                  <span className="sr-only">Permission</span>
                </th>
                {data.items.map((r) => (
                  <th key={r.key} scope="col" className="w-28 px-2 py-3 text-sm font-semibold">
                    {r.name}
                    <span className="block font-normal text-muted">
                      {r.users} {r.users === 1 ? 'user' : 'users'}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {areas.map((area) => (
                <Fragment key={area}>
                  <tr>
                    <th scope="colgroup" colSpan={data.items.length + 1} className="pt-7 pb-2 text-sm font-semibold text-muted">
                      {area}
                    </th>
                  </tr>
                  {data.permissions
                    .filter((p) => p.area === area)
                    .map((p) => (
                      <tr key={p.code} className="border-b border-line hover:bg-mist">
                        <th scope="row" className="sticky left-0 bg-white py-3 pr-4 font-medium">
                          {p.label}
                        </th>
                        {data.items.map((r) => {
                          const held = changes[r.key] ?? r.permissions
                          const on = held.includes(p.code)
                          return (
                            <td key={r.key} className="px-2 py-3">
                              <Checkbox
                                aria-label={`${r.name}: ${p.label}`}
                                checked={on}
                                disabled={!editable || r.locked || save.isPending}
                                onCheckedChange={() => {
                                  const next = on ? held.filter((c) => c !== p.code) : [...held, p.code]
                                  const rest = { ...changes }
                                  delete rest[r.key]
                                  const same = next.length === r.permissions.length && next.every((c) => r.permissions.includes(c))
                                  setChanges(same ? rest : { ...rest, [r.key]: next })
                                }}
                              />
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  )
}
