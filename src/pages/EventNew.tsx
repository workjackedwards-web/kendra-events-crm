import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import EventForm, { emptyEvent, toRow, type EventDraft } from '../components/EventForm'
import ChecklistPlanner from '../components/ChecklistPlanner'
import { Button, Card, ErrorNote, Loading, PageHeader } from '../components/ui'
import { all, createTasksFromTemplates, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { Organization, TaskTemplate } from '../lib/types'
import { BOOKED_STATUSES } from '../lib/constants'
import { today } from '../lib/dates'

export default function EventNew() {
  const nav = useNavigate()
  const loc = useLocation()
  const prefill = (loc.state as { draft?: Partial<EventDraft>; leadId?: string } | null) ?? {}
  const [draft, setDraft] = useState<EventDraft>({ ...emptyEvent(), ...prefill.draft })
  const [rows, setRows] = useState<TaskTemplate[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { data } = useLoad(async () => ({
    orgs: await all<Organization>('organizations', 'name', true),
    templates: await all<TaskTemplate>('task_templates', 'sort', true),
  }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.event_types.length) return setError('Pick at least one event type.')
    setBusy(true)
    setError(null)
    try {
      const row = toRow(draft)
      if (prefill.leadId) row.lead_id = prefill.leadId
      if (BOOKED_STATUSES.includes(draft.status)) row.booked_on = today()
      const ev = must(await supabase.from('events').insert(row).select('id').single()) as { id: string }
      await createTasksFromTemplates(ev.id, draft.start_at ?? null, rows)
      if (prefill.leadId) must(await supabase.from('leads').update({ status: 'Booked', event_id: ev.id }).eq('id', prefill.leadId))
      nav(`/events/${ev.id}`, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  if (!data) return <Loading />
  return (
    <form onSubmit={save}>
      <PageHeader title="New event" sub={prefill.leadId ? 'Converted from a lead. Details carried over.' : undefined} />
      <ErrorNote error={error} />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <EventForm value={draft} onChange={setDraft} orgs={data.orgs} />
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card title="Auto-generated checklist">
            <ChecklistPlanner templates={data.templates} types={draft.event_types} startAt={draft.start_at} onChange={setRows} />
          </Card>
          <Button variant="primary" className="w-full" disabled={busy}>
            {busy ? 'Saving…' : 'Create event'}
          </Button>
        </div>
      </div>
    </form>
  )
}
