'use client'
import { guidedSteps, type FormField, type GuidedStep } from '@/shared/forms/logic'
import { Sortable, SortableItem } from '../fields/sortable'
import { TextField } from '../text-field'
import { Button } from '../ui/button'
import { Empty } from '../ui/feedback'

interface Props {
  fields: FormField[]
  steps: GuidedStep[]
  error: (path: string) => string | undefined
  onChange: (steps: GuidedStep[]) => void
}

/** How Guided Contact asks this form: the order, the wording, and which fields share a screen. */
export function GuidedSteps({ fields, steps, error, onChange }: Props) {
  const on = fields.filter((f) => f.enabled)
  // the website's own rule, with conditions left out so every possible question is listed
  const rows = guidedSteps({ fields: on.map((f) => ({ ...f, condition: null })), guided: { steps } }, {}).map((s) => ({
    ...s,
    question: steps.find((x) => x.fields.includes(s.fields[0].id))?.question ?? '',
  }))
  const save = (next: typeof rows) => onChange(next.map((s) => ({ ...s, fields: s.fields.map((f) => f.id) })))
  const edit = (i: number, patch: Partial<(typeof rows)[number]>) => save(rows.map((s, n) => (n === i ? { ...s, ...patch } : s)))
  if (!rows.length) return <Empty title="Add fields first." />
  return (
    <>
      <p className="mb-4 text-muted">Guided Contact asks one question per screen. Write {'{name}'} to use the visitor’s first name once they have given it.</p>
      <Sortable
        ids={rows.map((s) => s.fields[0].id)}
        onMove={(from, to) => {
          const next = [...rows]
          next.splice(to, 0, ...next.splice(from, 1))
          save(next)
        }}
      >
        <ol className="divide-y divide-line border-y border-line">
          {rows.map((step, i) => (
            <SortableItem key={step.fields[0].id} id={step.fields[0].id} label={step.question || step.fields[0].label} className="flex items-start gap-3 py-5">
              {(handle) => (
                <>
                  {handle}
                  <div className="min-w-0 flex-1 space-y-3">
                    <p className="text-sm text-muted">
                      {i + 1}. {step.fields.map((f) => f.label || 'Untitled').join(' and ')}
                      {step.fields.some((f) => f.condition) && ', shown on a condition'}
                    </p>
                    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                      <TextField label="Question" value={step.question} maxLength={160} placeholder={step.fields[0].label} error={error(`guided.${i}.question`)} onChange={(e) => edit(i, { question: e.target.value })} />
                      <TextField label="Text below it" value={step.hint} maxLength={200} error={error(`guided.${i}.hint`)} onChange={(e) => edit(i, { hint: e.target.value })} />
                    </div>
                    <div className="flex flex-wrap gap-4">
                      {i > 0 && (
                        <Button variant="link" className="text-sm" onClick={() => save(rows.flatMap((s, n) => (n === i ? [] : n === i - 1 ? [{ ...s, fields: [...s.fields, ...step.fields] }] : [s])))}>
                          Ask on the same screen as the one above
                        </Button>
                      )}
                      {step.fields.length > 1 && (
                        <Button
                          variant="link"
                          className="text-sm"
                          onClick={() => save(rows.flatMap((s, n) => (n === i ? s.fields.map((f, k) => (k ? { fields: [f], question: '', hint: '' } : { ...s, fields: [f] })) : [s])))}
                        >
                          Ask separately
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </SortableItem>
          ))}
        </ol>
      </Sortable>
    </>
  )
}
