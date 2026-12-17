import { useState } from 'react'
import { Button, Card, Empty, ErrorNote, Field, Input, Loading, PageHeader, Select, Textarea, cx } from '../components/ui'
import { all, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { Template } from '../lib/types'
import { PLACEHOLDERS } from '../lib/merge'

const CATEGORIES = ['Outreach', 'Follow-up', 'Confirmation', 'Reminder', 'Donation', 'Thank you', 'Recap', 'Team memo', 'Notes', 'Email']

export default function Templates() {
  const { data, reload } = useLoad(() => all<Template>('templates', 'name', true))
  const [sel, setSel] = useState<Partial<Template> | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!data) return <Loading />
  const groups = CATEGORIES.map((c) => ({ c, items: data.filter((t) => t.category === c) })).filter((g) => g.items.length)

  async function save() {
    if (!sel?.name) return setError('Name is required.')
    const row = { name: sel.name, category: sel.category ?? 'Email', subject: sel.subject ?? null, body: sel.body ?? '' }
    const res = sel.id ? await supabase.from('templates').update(row).eq('id', sel.id).select().single() : await supabase.from('templates').insert(row).select().single()
    if (res.error) return setError(res.error.code === '23505' ? 'A template with that name already exists.' : res.error.message)
    setSel(res.data as Template)
    setError(null)
    reload()
  }
  async function remove() {
    if (!sel?.id || !confirm('Delete this template?')) return
    must(await supabase.from('templates').delete().eq('id', sel.id))
    setSel(null)
    reload()
  }
  function insert(p: string) {
    setSel({ ...sel, body: `${sel?.body ?? ''}{{${p}}}` })
  }

  return (
    <div>
      <PageHeader
        title="Templates"
        sub="Reusable emails, recaps and memos. Open an event, partner or lead to fill one in automatically."
        actions={
          <Button variant="primary" onClick={() => setSel({ category: 'Outreach', body: '' })}>
            + Template
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <Card className={cx(sel && 'hidden lg:block')}>
          {groups.length === 0 && <Empty>No templates yet.</Empty>}
          {groups.map((g) => (
            <div key={g.c} className="mb-3">
              <div className="mb-1 text-xs font-medium uppercase tracking-wide text-stone-500">{g.c}</div>
              {g.items.map((t) => (
                <button key={t.id} onClick={() => setSel(t)} className={cx('block w-full rounded-lg px-2 py-1.5 text-left text-sm', sel?.id === t.id ? 'bg-amber-50 font-medium' : 'hover:bg-stone-50')}>
                  {t.name}
                </button>
              ))}
            </div>
          ))}
        </Card>
        {sel && (
          <Card>
            <ErrorNote error={error} />
            <button className="mb-3 text-xs text-stone-500 lg:hidden" onClick={() => setSel(null)}>
              ← All templates
            </button>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <Input value={sel.name ?? ''} onChange={(e) => setSel({ ...sel, name: e.target.value })} />
              </Field>
              <Field label="Category">
                <Select options={CATEGORIES} value={sel.category ?? 'Email'} onChange={(e) => setSel({ ...sel, category: e.target.value })} />
              </Field>
              <Field label="Subject" className="sm:col-span-2">
                <Input value={sel.subject ?? ''} onChange={(e) => setSel({ ...sel, subject: e.target.value })} />
              </Field>
              <Field label="Body" className="sm:col-span-2">
                <Textarea rows={14} value={sel.body ?? ''} onChange={(e) => setSel({ ...sel, body: e.target.value })} />
              </Field>
            </div>
            <div className="mt-2">
              <div className="mb-1 text-xs text-stone-500">Insert a field (filled from the event/partner when used):</div>
              <div className="flex flex-wrap gap-1">
                {PLACEHOLDERS.map((p) => (
                  <button key={p} onClick={() => insert(p)} className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] hover:bg-stone-200">
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex justify-between">
              {sel.id ? (
                <Button variant="danger" onClick={remove}>
                  Delete
                </Button>
              ) : (
                <span />
              )}
              <Button variant="primary" onClick={save}>
                Save
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
