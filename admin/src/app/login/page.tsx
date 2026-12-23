'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { AuthFrame } from '@/components/auth-frame'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { api, keepToken } from '@/lib/api'
import type { Account } from '@/lib/types'

const schema = z.object({ email: z.email('Enter your email address.'), password: z.string().min(1, 'Enter your password.') })

export default function LoginPage() {
  const router = useRouter()
  const client = useQueryClient()
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })
  const signIn = useMutation({
    mutationFn: (body: z.infer<typeof schema>) => api<Account>('/auth/login', { body }).then(keepToken),
    meta: { quiet: true },
    onSuccess: (account) => {
      client.clear()
      client.setQueryData(['account'], account)
      const next = new URLSearchParams(location.search).get('next') ?? '/'
      // only paths on this panel
      router.replace(/^\/(?![/\\])/.test(next) ? next : '/')
    },
  })
  return (
    <AuthFrame title="Sign in">
      <form onSubmit={form.handleSubmit((values) => signIn.mutate(values))} noValidate className="space-y-5">
        <TextField label="Email" type="email" autoComplete="username" autoFocus error={form.formState.errors.email?.message} {...form.register('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={form.formState.errors.password?.message}
          {...form.register('password')}
        />
        {signIn.error && (
          <p role="alert" className="text-sm font-medium text-brand">
            {signIn.error.message}
          </p>
        )}
        <Button type="submit" busy={signIn.isPending} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthFrame>
  )
}
