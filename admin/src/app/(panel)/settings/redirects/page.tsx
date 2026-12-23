'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useConfirm } from '@/components/confirm'
import { Page } from '@/components/page'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Empty, ErrorState, Loading } from '@/components/ui/feedback'
import { api, ApiError } from '@/lib/api'

interface Redirect {
  id: string
  from_path: string
  to_path: string
}
const schema = z.object({ from_path: z.string().startsWith('/', 'Start with /'), to_path: z.string().min(1, 'Enter a page path or web address.') })

export default function RedirectsPage() {
  const client = useQueryClient()
  const confirm = useConfirm()
  const { data, error, refetch } = useQuery({ queryKey: ['redirects'], queryFn: () => api<{ items: Redirect[] }>('/redirects') })
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { from_path: '', to_path: '' } })
  const refresh = () => client.invalidateQueries({ queryKey: ['redirects'] })
  const add = useMutation({
    mutationFn: (body: z.infer<typeof schema>) => api('/redirects', { body }),
    meta: { quiet: true },
    onSuccess: () => {
      form.reset()
      refresh()
      toast('Redirect added.')
    },
    onError: (e) => {
      if (!(e instanceof ApiError) || !Object.keys(e.fields).length) return void toast.error(e.message)
      for (const [name, message] of Object.entries(e.fields)) form.setError(name as 'to_path', { message })
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => api(`/redirects/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      refresh()
      toast('Redirect removed.')
    },
  })
  const { errors } = form.formState
  return (
    <Page title="Redirects" note="Send visitors from an old address to a new one. Changing the address of a live article or project adds one for you.">
      <form onSubmit={form.handleSubmit((v) => add.mutate(v))} noValidate className="mb-10 grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <TextField label="Old address" placeholder="/old-page" error={errors.from_path?.message} {...form.register('from_path')} />
        <TextField label="New address" placeholder="/contact" error={errors.to_path?.message} {...form.register('to_path')} />
        <Button type="submit" busy={add.isPending} className="sm:mt-[1.85rem]">
          Add redirect
        </Button>
      </form>
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : !data.items.length ? (
        <Empty title="No redirects yet." />
      ) : (
        <ul className="divide-y divide-line border-y border-ink/80">
          {data.items.map((r) => (
            <li key={r.id} className="flex items-center gap-4 py-3">
              <span className="min-w-0 flex-1 font-semibold break-all">{r.from_path}</span>
              <ArrowRight className="size-4 shrink-0 text-muted" aria-label="to" />
              <span className="min-w-0 flex-1 break-all">{r.to_path}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove the redirect from ${r.from_path}`}
                onClick={async () => {
                  if (await confirm({ title: 'Remove this redirect?', text: `${r.from_path} will show a page not found message.`, action: 'Remove', danger: true })) remove.mutate(r.id)
                }}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
