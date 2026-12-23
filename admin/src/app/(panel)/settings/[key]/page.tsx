'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { toast } from 'sonner'
import { EditorBar, Revisions, useEditorForm, useLeaveGuard } from '@/components/editor'
import { FieldForm } from '@/components/fields/field-form'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { ErrorState, Loading, Tag } from '@/components/ui/feedback'
import { api } from '@/lib/api'
import type { Data, FieldDef } from '@/lib/types'

interface Setting {
  key: string
  name: string
  help: string
  fields: FieldDef[]
  data: Data
  version: number
}

export default function SettingPage() {
  const { key } = useParams<{ key: string }>()
  const { data, error, refetch } = useQuery({
    queryKey: ['setting', key],
    queryFn: () => api<Setting>(`/settings/${key}`),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  if (error) return <Page title="Settings"><ErrorState error={error} retry={() => refetch()} /></Page>
  if (!data) return <Page title="Settings"><Loading /></Page>
  return <SettingForm key={key} initial={data} />
}

function SettingForm({ initial }: { initial: Setting }) {
  const client = useQueryClient()
  const [setting, setSetting] = useState(initial)
  const [history, setHistory] = useState(false)
  const { form, check, showError } = useEditorForm(setting.fields, setting.data)
  const dirty = form.formState.isDirty
  const path = `/settings/${setting.key}`
  useLeaveGuard(dirty)
  const load = (next: Setting) => {
    setSetting(next)
    form.reset(next.data)
    client.invalidateQueries({ queryKey: ['revisions', path] })
  }
  const save = useMutation({
    mutationFn: () => api<Setting>(path, { method: 'PUT', body: { data: form.getValues(), version: setting.version } }),
    meta: { quiet: true },
    onError: showError,
    onSuccess: (next) => {
      load(next)
      toast('Changes are live.')
    },
  })
  return (
    <Page title={setting.name} note={setting.help}>
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (dirty && !save.isPending && check(true)) save.mutate()
          }}
        >
          <div className="max-w-3xl">
            <FieldForm fields={setting.fields} />
          </div>
          <EditorBar state={dirty ? <Tag tone="alert">Unsaved changes</Tag> : <Tag tone="live">Live</Tag>}>
            <Button variant="ghost" onClick={() => setHistory(true)}>
              Earlier versions
            </Button>
            <Button type="submit" busy={save.isPending} disabled={!dirty}>
              Save and publish
            </Button>
          </EditorBar>
        </form>
      </FormProvider>
      <Revisions
        path={path}
        open={history}
        onClose={() => setHistory(false)}
        onRestored={(next) => {
          load(next)
          toast('Version restored. It is live now.')
        }}
      />
    </Page>
  )
}
