'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Copy, GitBranch, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { EditorBar, openPreview, Revisions, useLeaveGuard } from '@/components/editor'
import { SwitchInput } from '@/components/fields/inputs'
import { Sortable, SortableItem } from '@/components/fields/sortable'
import { FieldSettings } from '@/components/forms/field-settings'
import { GuidedSteps } from '@/components/forms/guided-steps'
import { copyField, freeKey, newField, TYPES, type FormDraft, type FormDetail } from '@/components/forms/types'
import { Page } from '@/components/page'
import { DEVICES, PreviewFrame, type Device } from '@/components/preview-frame'
import { Frame, TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Empty, ErrorState, Loading, Tag } from '@/components/ui/feedback'
import { Textarea } from '@/components/ui/input'
import { Menu, MenuItem } from '@/components/ui/menu'
import { Segmented } from '@/components/ui/tabs'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { FormView } from '@/shared/forms/FormView'
import type { FieldType, FormField } from '@/shared/forms/logic'

const TABS = [
  { value: 'fields', label: 'Fields' },
  { value: 'text', label: 'Text' },
  { value: 'guided', label: 'Guided Contact' },
] as const
type Tab = (typeof TABS)[number]['value']
const BACK = { href: '/forms', label: 'Form Builder' }

export default function FormPage() {
  const { id } = useParams<{ id: string }>()
  const { data, error, refetch } = useQuery({
    queryKey: ['form', id],
    queryFn: () => api<FormDetail>(`/forms/${id}`),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  if (error) return <Page title="Form" back={BACK}><ErrorState error={error} retry={() => refetch()} /></Page>
  if (!data) return <Page title="Form" back={BACK}><Loading /></Page>
  return <Builder key={id} initial={data} />
}

function Builder({ initial }: { initial: FormDetail }) {
  const { can } = useAccount()
  const client = useQueryClient()
  const confirm = useConfirm()
  const [saved, setSaved] = useState(initial)
  const [data, setData] = useState(initial.data)
  // messages from the API, kept by field id so they stay with a field that is moved
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [tab, setTab] = useState<Tab>('fields')
  const [open, setOpen] = useState<string | null>(null)
  const [history, setHistory] = useState(false)
  const { fields } = data
  const editable = saved.can_edit
  const dirty = JSON.stringify(data) !== JSON.stringify(saved.data)
  const path = `/forms/${saved.id}`
  useLeaveGuard(dirty)

  const set = (patch: Partial<FormDraft>) => {
    setData((d) => ({ ...d, ...patch }))
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !(k.split('.')[0] in patch) && k !== 'fields')))
  }
  const setField = (id: string, patch: Partial<FormField>) => {
    setData((d) => ({
      ...d,
      fields: d.fields.map((f) => {
        if (f.id !== id) return f
        const next = { ...f, ...patch }
        // a field that was never saved takes its stored name from the label
        if ('label' in patch && !saved.data.fields.some((s) => s.id === id)) next.key = freeKey(next.label, d.fields.filter((o) => o.id !== id))
        return next
      }),
    }))
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith(`${id}.`))))
  }
  const insert = (field: FormField, at = fields.length) => {
    set({ fields: [...fields.slice(0, at), field, ...fields.slice(at)] })
    setOpen(field.id)
    requestAnimationFrame(() => document.getElementById(`field-${field.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }
  const remove = async (field: FormField) => {
    const users = fields.filter((f) => f.condition?.rules.some((r) => r.field === field.id))
    const text = users.length
      ? `${users.map((f) => `“${f.label}”`).join(', ')} depends on it and will need a new condition. Enquiries already received keep their answers.`
      : 'Visitors stop seeing it when you publish. Enquiries already received keep their answers.'
    if (await confirm({ title: `Delete “${field.label || 'this field'}”?`, text, action: 'Delete', danger: true })) set({ fields: fields.filter((f) => f.id !== field.id) })
  }

  const load = (next: FormDetail) => {
    setSaved(next)
    setData(next.data)
    setErrors({})
    client.invalidateQueries({ queryKey: ['forms'] })
    client.invalidateQueries({ queryKey: ['revisions', path] })
  }
  const showError = (error: unknown) => {
    if (!(error instanceof ApiError)) return void toast.error('Something went wrong. Please try again.')
    toast.error(error.message)
    const keyed = Object.entries(error.fields).map(([place, text]) => {
      const [area, index, ...rest] = place.split('.')
      return [area === 'fields' && rest.length ? `${data.fields[Number(index)]?.id}.${rest.join('.')}` : place, text] as const
    })
    setErrors(Object.fromEntries(keyed))
    const [first] = keyed.map(([k]) => k)
    if (!first) return
    const field = data.fields.find((f) => first.startsWith(f.id))
    setTab(field || first === 'fields' ? 'fields' : first.startsWith('guided') ? 'guided' : 'text')
    if (field) setOpen(field.id)
    requestAnimationFrame(() => document.querySelector('main [role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }
  const store = async () => {
    if (dirty) load(await api<FormDetail>(path, { method: 'PUT', body: { data, version: saved.version } }))
  }
  const shared = { meta: { quiet: true }, onError: showError }
  const save = useMutation({ mutationFn: store, onSuccess: () => toast('Draft saved.'), ...shared })
  const publish = useMutation({
    mutationFn: async () => {
      await store()
      return api<FormDetail>(`${path}/publish`, { method: 'POST' })
    },
    onSuccess: (next) => {
      load(next)
      toast('Changes are live.')
    },
    ...shared,
  })
  const preview = useMutation({
    mutationFn: async () => {
      await store()
      await openPreview(tab === 'guided' ? '/contact/guided' : `/contact?path=${saved.slug}`)
    },
    ...shared,
  })
  const busy = save.isPending || publish.isPending || preview.isPending

  return (
    <Page
      title={data.name || 'Form'}
      wide
      back={BACK}
      actions={
        can('enquiries.manage') && (
          <Button asChild variant="outline">
            <Link href={`/enquiries/${saved.slug}`}>
              {saved.enquiries} {saved.enquiries === 1 ? 'enquiry' : 'enquiries'}
            </Link>
          </Button>
        )
      }
    >
      <div className="grid gap-x-12 gap-y-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Segmented label="Part of the form" className="mb-6" value={tab} onChange={setTab} options={TABS as unknown as { value: Tab; label: string }[]} />
          <fieldset disabled={!editable} className="min-w-0">
            {tab === 'fields' && (
              <>
                {errors.fields && (
                  <p role="alert" className="mb-4 font-medium text-brand">
                    {errors.fields}
                  </p>
                )}
                {fields.length ? (
                  <Sortable
                    ids={fields.map((f) => f.id)}
                    onMove={(from, to) => {
                      const next = [...fields]
                      next.splice(to, 0, ...next.splice(from, 1))
                      set({ fields: next })
                    }}
                  >
                    <ol className="divide-y divide-line border-y border-ink/80">
                      {fields.map((field, i) => (
                        <SortableItem key={field.id} id={field.id} label={field.label || `field ${i + 1}`} disabled={!editable}>
                          {(handle) => (
                            <div id={`field-${field.id}`}>
                              <FieldHeader
                                field={field}
                                handle={handle}
                                open={open === field.id}
                                wrong={Object.keys(errors).some((k) => k.startsWith(field.id))}
                                editable={editable}
                                full={fields.length >= saved.limits.max_fields}
                                onOpen={() => setOpen(open === field.id ? null : field.id)}
                                onRequire={(required) => setField(field.id, { required })}
                                onToggle={(enabled) => setField(field.id, { enabled })}
                                onCopy={() => insert(copyField(field, fields), i + 1)}
                                onDelete={() => remove(field)}
                              />
                              {open === field.id && (
                                <div className="border-t border-line px-1 pt-5 pb-8 sm:pl-10">
                                  <FieldSettings field={field} all={fields} limits={saved.limits} error={(name) => errors[`${field.id}.${name}`]} onChange={(patch) => setField(field.id, patch)} />
                                  {editable && fields.length < saved.limits.max_fields && (
                                    <Button variant="outline" size="sm" className="mt-6 sm:hidden" onClick={() => insert(copyField(field, fields), i + 1)}>
                                      <Copy /> Duplicate field
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </SortableItem>
                      ))}
                    </ol>
                  </Sortable>
                ) : (
                  <Empty title="No fields yet." />
                )}
                {editable && fields.length < saved.limits.max_fields && (
                  <div className="mt-5">
                    <Menu
                      align="start"
                      trigger={
                        <Button variant="outline">
                          <Plus /> Add field
                        </Button>
                      }
                    >
                      <div className="grid grid-cols-2">
                        {Object.entries(TYPES).map(([type, { label, icon: Icon }]) => (
                          <MenuItem key={type} onSelect={() => insert(newField(type as FieldType, fields))}>
                            <Icon aria-hidden /> {label}
                          </MenuItem>
                        ))}
                      </div>
                    </Menu>
                  </div>
                )}
              </>
            )}
            {tab === 'text' && <FormText data={data} errors={errors} onChange={set} />}
            {tab === 'guided' && <GuidedSteps fields={fields} steps={data.guided.steps} error={(p) => errors[p]} onChange={(steps) => set({ guided: { steps } })} />}
          </fieldset>
        </div>
        <Preview data={data} slug={saved.slug} />
      </div>

      <EditorBar
        state={
          <>
            {dirty ? (
              <Tag tone="alert">Unsaved changes</Tag>
            ) : (
              <Tag tone={saved.is_live ? 'live' : 'quiet'}>{saved.is_live ? `Version ${saved.published_version} is live` : saved.published_version ? 'Switched off' : 'Draft'}</Tag>
            )}
            {!dirty && saved.has_changes && saved.published_version > 0 && <span className="text-muted">Draft has changes that are not live</span>}
            {!editable && <span className="text-muted">You can view this but not change it.</span>}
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
          <MenuItem disabled={dirty} onSelect={() => setHistory(true)}>
            Published versions
          </MenuItem>
        </Menu>
        {editable && (
          <>
            <Button variant="outline" busy={preview.isPending} disabled={busy} onClick={() => preview.mutate()}>
              Preview
            </Button>
            <Button variant="outline" busy={save.isPending} disabled={busy || !dirty} onClick={() => save.mutate()}>
              Save draft
            </Button>
          </>
        )}
        {saved.can_publish && (
          <Button busy={publish.isPending} disabled={busy || (!dirty && !saved.has_changes)} onClick={() => publish.mutate()}>
            Publish
          </Button>
        )}
      </EditorBar>
      <Revisions
        path={path}
        open={history}
        onClose={() => setHistory(false)}
        restoreWith={(revision_id) => api<never>(`${path}/restore`, { body: { revision_id } })}
        onRestored={(next) => {
          load(next)
          toast('Version restored as a draft. Publish to make it live.')
        }}
      />
    </Page>
  )
}

interface HeaderProps {
  field: FormField
  handle: React.ReactNode
  open: boolean
  wrong: boolean
  editable: boolean
  full: boolean
  onOpen: () => void
  onRequire: (required: boolean) => void
  onToggle: (enabled: boolean) => void
  onCopy: () => void
  onDelete: () => void
}

function FieldHeader({ field, handle, open, wrong, editable, full, onOpen, onRequire, onToggle, onCopy, onDelete }: HeaderProps) {
  const { icon: Icon, label: type } = TYPES[field.type]
  const name = field.label || 'Untitled field'
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {handle}
      <button type="button" aria-expanded={open} onClick={onOpen} className={cn('flex min-w-0 flex-1 items-center gap-3 py-3.5 text-left', !field.enabled && 'opacity-45')}>
        <Icon className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate font-semibold', wrong && 'text-brand')}>
            {name}
            {field.required && <span className="text-brand"> *</span>}
          </span>
          <span className="flex items-center gap-1.5 text-sm text-muted">
            {type}
            {!field.enabled && ', off'}
            {field.condition && (
              <>
                <GitBranch className="size-3.5" aria-hidden /> Conditional
              </>
            )}
          </span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted transition-transform max-sm:hidden', open && 'rotate-180')} aria-hidden />
      </button>
      {field.type !== 'hidden' && (
        <button
          type="button"
          disabled={!editable}
          aria-label={`${field.required ? 'Required' : 'Optional'}: ${name}`}
          title={field.required ? 'Make optional' : 'Make required'}
          onClick={() => onRequire(!field.required)}
          className={cn(
            'mr-1 w-20 shrink-0 rounded-sm border py-1 text-sm font-medium transition-colors enabled:hover:border-ink',
            field.required ? 'border-ink text-ink' : 'border-ink/15 text-muted',
          )}
        >
          {field.required ? 'Required' : 'Optional'}
        </button>
      )}
      <Switch aria-label={`Use ${name}`} checked={field.enabled} disabled={!editable} onCheckedChange={onToggle} />
      {editable && (
        <>
          <Button variant="ghost" size="icon" className="max-sm:hidden" aria-label={`Duplicate ${name}`} disabled={full} onClick={onCopy}>
            <Copy />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Delete ${name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        </>
      )}
    </div>
  )
}

function FormText({ data, errors, onChange }: { data: FormDraft; errors: Record<string, string>; onChange: (patch: Partial<FormDraft>) => void }) {
  const line = (name: 'name' | 'title' | 'heading' | 'submit_label', label: string, max: number, help?: string) => (
    <TextField label={label} value={data[name]} maxLength={max} help={help} error={errors[name]} onChange={(e) => onChange({ [name]: e.target.value })} />
  )
  const long = (name: 'description' | 'intro' | 'consent', label: string, max: number, help?: string) => (
    <Frame id={`form-${name}`} label={label} help={help} error={errors[name]}>
      <Textarea id={`form-${name}`} aria-describedby={`form-${name}-note`} value={data[name]} maxLength={max} onChange={(e) => onChange({ [name]: e.target.value })} />
    </Frame>
  )
  return (
    <div className="space-y-6">
      <SwitchInput
        def={{ name: 'is_active', label: 'Show on the website', kind: 'bool', default: true, help: 'Takes effect when you publish.' }}
        value={data.is_active}
        onChange={(is_active) => onChange({ is_active })}
      />
      {line('name', 'Name', 80, 'Used here and on enquiries.')}
      {line('title', 'Tab name', 60, 'What visitors choose on the Contact page.')}
      {long('description', 'Short description', 300, 'Shown under the tab name in Guided Contact.')}
      {line('heading', 'Heading', 80)}
      {long('intro', 'Text', 400)}
      {long('consent', 'Consent text', 600, 'Visitors tick this before they can send the form.')}
      {line('submit_label', 'Button', 60)}
    </div>
  )
}

/** The website's own form, drawn from what is on screen now. */
function Preview({ data, slug }: { data: FormDraft; slug: string }) {
  const [device, setDevice] = useState<Device>('desktop')
  const [message, setMessage] = useState('')
  const fields = data.fields.map((f) => ({ ...f, label: f.label || 'Untitled field', options: f.options.filter((o) => o.trim()) }))
  return (
    <section className="min-w-0 xl:sticky xl:top-8 xl:self-start">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Preview</h2>
        <Segmented label="Screen" value={device} onChange={setDevice} options={DEVICES} />
      </div>
      <PreviewFrame device={device} label="Form preview" className="max-h-[calc(100dvh-22rem)] min-h-80 bg-mist">
        <div style={{ padding: device === 'mobile' ? '32px 20px 48px' : '56px 170px 80px', background: '#f8f8f8' }}>
          <h3 style={{ margin: 0, fontSize: device === 'mobile' ? 32 : 52, lineHeight: 1, letterSpacing: '-0.03em' }}>{data.heading}</h3>
          <p style={{ margin: '20px 0 12px', fontSize: 18, lineHeight: 1.35, letterSpacing: '-0.02em' }}>{data.intro}</p>
          <FormView
            // starts again when fields or their starting values change
            key={fields.map((f) => f.id + f.type + f.default).join()}
            form={{ ...data, fields, slug, version: 0 }}
            message={message}
            onSubmit={() => setMessage('Everything is filled in correctly. This is a preview, so nothing was sent.')}
          />
        </div>
      </PreviewFrame>
    </section>
  )
}
