'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { EditorBar, openPreview, Revisions, useEditorForm, useLeaveGuard } from '@/components/editor'
import { CarouselEditor } from '@/components/editors/carousel'
import { HeroEditor } from '@/components/editors/hero'
import { LogosEditor } from '@/components/editors/logos'
import { FieldForm } from '@/components/fields/field-form'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { ErrorState, Loading, Tag } from '@/components/ui/feedback'
import { Menu, MenuItem } from '@/components/ui/menu'
import { api } from '@/lib/api'
import type { SectionDetail } from '@/lib/types'

const EDITORS: Record<string, typeof HeroEditor | undefined> = { hero: HeroEditor, 'photo-carousel': CarouselEditor, 'client-logos': LogosEditor }

export default function SectionPage() {
  const { slug, section } = useParams<{ slug: string; section: string }>()
  const { data, error, refetch } = useQuery({
    queryKey: ['section', slug, section],
    queryFn: () => api<SectionDetail>(`/pages/${slug}/sections/${section}`),
    // always start from the latest saved copy, and never swap it while someone is typing
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  if (error) return <Page title="Section"><ErrorState error={error} retry={() => refetch()} /></Page>
  if (!data) return <Page title="Section"><Loading /></Page>
  return <SectionEditor key={data.key} initial={data} />
}

function SectionEditor({ initial }: { initial: SectionDetail }) {
  const { can } = useAccount()
  const client = useQueryClient()
  const confirm = useConfirm()
  const [section, setSection] = useState(initial)
  const [visible, setVisible] = useState(initial.is_visible)
  const [history, setHistory] = useState(false)
  const { form, check, showError } = useEditorForm(section.fields, section.data)
  const path = `/pages/${section.page.slug}/sections/${section.key}`
  const dirty = form.formState.isDirty || visible !== section.is_visible
  useLeaveGuard(dirty)

  const load = (next: SectionDetail) => {
    setSection(next)
    setVisible(next.is_visible)
    form.reset(next.data)
    client.invalidateQueries({ queryKey: ['page', section.page.slug] })
    client.invalidateQueries({ queryKey: ['revisions', path] })
  }
  const store = () => api<SectionDetail>(path, { method: 'PUT', body: { data: form.getValues(), is_visible: visible, version: section.version } })

  const save = useMutation({
    mutationFn: store,
    meta: { quiet: true },
    onSuccess: (next) => {
      load(next)
      toast('Draft saved.')
    },
    onError: showError,
  })
  const publish = useMutation({
    mutationFn: async () => {
      // keep the saved draft even if publishing is refused
      if (dirty) load(await store())
      return api<SectionDetail>(`${path}/publish`, { method: 'POST' })
    },
    meta: { quiet: true },
    onSuccess: (next) => {
      load(next)
      client.invalidateQueries({ queryKey: ['content', 'clients'] })
      toast('Changes are live.')
    },
    onError: showError,
  })
  const preview = useMutation({
    mutationFn: async () => {
      if (dirty) load(await store())
      await openPreview(section.page.path)
    },
    meta: { quiet: true },
    onError: showError,
  })
  const discard = useMutation({
    mutationFn: () => api<SectionDetail>(`${path}/discard`, { method: 'POST' }),
    onSuccess: (next) => {
      load(next)
      toast('Draft discarded.')
    },
  })
  const busy = save.isPending || publish.isPending || preview.isPending || discard.isPending
  const Bespoke = EDITORS[section.editor]

  return (
    <Page title={section.name} note={section.help} back={{ href: `/pages/${section.page.slug}`, label: section.page.name }} wide={Boolean(Bespoke)}>
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy && dirty && check(false)) save.mutate()
          }}
        >
          <div className={Bespoke ? undefined : 'max-w-3xl'}>{Bespoke ? <Bespoke section={section} /> : <FieldForm fields={section.fields} />}</div>
          <EditorBar
            state={
              <>
                {dirty ? <Tag tone="alert">Unsaved changes</Tag> : section.has_changes ? <Tag tone="wait">Draft saved, not live yet</Tag> : <Tag tone={section.is_live ? 'live' : 'quiet'}>{section.is_live ? 'Live' : 'Hidden'}</Tag>}
                {section.hideable && (
                  <label className="flex items-center gap-2 font-medium">
                    <Switch checked={visible} onCheckedChange={setVisible} aria-label="Show on the website" /> Show on the website
                  </label>
                )}
              </>
            }
          >
            <Menu
              trigger={
                <Button variant="ghost" size="icon" aria-label="More">
                  <MoreHorizontal />
                </Button>
              }
            >
              <MenuItem onSelect={() => setHistory(true)}>Published versions</MenuItem>
              <MenuItem
                danger
                disabled={!section.published || (!section.has_changes && !dirty) || busy}
                onSelect={async () => {
                  if (await confirm({ title: 'Discard the draft?', text: 'The form goes back to what is live now.', action: 'Discard', danger: true })) discard.mutate()
                }}
              >
                Discard draft
              </MenuItem>
            </Menu>
            <Button variant="outline" busy={preview.isPending} disabled={busy} onClick={() => check(false) && preview.mutate()}>
              Preview
            </Button>
            <Button type="submit" variant="outline" busy={save.isPending} disabled={busy || !dirty}>
              Save draft
            </Button>
            {can('pages.publish') && (
              <Button busy={publish.isPending} disabled={busy || (!dirty && !section.has_changes)} onClick={() => check(true) && publish.mutate()}>
                Publish
              </Button>
            )}
          </EditorBar>
        </form>
      </FormProvider>
      <Revisions
        path={path}
        open={history}
        onClose={() => setHistory(false)}
        onRestored={(next) => {
          load(next)
          toast('Version restored as a draft. Publish to make it live.')
        }}
      />
    </Page>
  )
}
