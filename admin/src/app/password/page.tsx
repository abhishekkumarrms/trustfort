'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { AuthFrame } from '@/components/auth-frame'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { api, ApiError, keepToken } from '@/lib/api'
import type { Account } from '@/lib/types'

const schema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password.'),
    new_password: z.string().min(12, 'Use at least 12 characters.'),
    repeat: z.string(),
  })
  .refine((v) => v.new_password === v.repeat, { path: ['repeat'], message: 'The passwords do not match.' })

export default function PasswordPage() {
  const router = useRouter()
  const client = useQueryClient()
  const account = useQuery({ queryKey: ['account'], queryFn: () => api<Account>('/auth/me').then(keepToken), retry: false })
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { current_password: '', new_password: '', repeat: '' } })
  const change = useMutation({
    mutationFn: ({ current_password, new_password }: z.infer<typeof schema>) =>
      api<Account>('/auth/password', { body: { current_password, new_password } }).then(keepToken),
    meta: { quiet: true },
    onSuccess: (next) => {
      client.setQueryData(['account'], next)
      toast('Password changed.')
      router.replace('/')
    },
    onError: (e) => {
      if (e instanceof ApiError)
        for (const [name, message] of Object.entries(e.fields)) form.setError(name as 'new_password', { message })
    },
  })
  useEffect(() => {
    if (account.error) router.replace('/login')
  }, [account.error, router])

  const { errors } = form.formState
  const general = change.error && !(change.error instanceof ApiError && Object.keys(change.error.fields).length)
  return (
    <AuthFrame title={account.data?.user.must_change_password ? 'Choose a password' : 'Change password'}>
      <form onSubmit={form.handleSubmit((values) => change.mutate(values))} noValidate className="space-y-5">
        <TextField label="Current password" type="password" autoComplete="current-password" error={errors.current_password?.message} {...form.register('current_password')} />
        <TextField label="New password" type="password" autoComplete="new-password" help="At least 12 characters." error={errors.new_password?.message} {...form.register('new_password')} />
        <TextField label="Repeat new password" type="password" autoComplete="new-password" error={errors.repeat?.message} {...form.register('repeat')} />
        {general && (
          <p role="alert" className="text-sm font-medium text-brand">
            {change.error?.message}
          </p>
        )}
        <Button type="submit" busy={change.isPending} disabled={!account.data} className="w-full">
          Save password
        </Button>
        {account.data && !account.data.user.must_change_password && (
          <Button variant="ghost" className="w-full" onClick={() => router.back()}>
            Cancel
          </Button>
        )}
      </form>
    </AuthFrame>
  )
}
