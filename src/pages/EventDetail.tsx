import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import EventForm, { ResultsFields, toRow, type EventDraft } from '../components/EventForm'
import { TaskEditor, TaskListView } from '../components/TaskList'
import Interactions from '../components/Interactions'
import Documents from '../components/Documents'
import TemplateUse from '../components/TemplateUse'
import { Badge, Button, Card, ErrorNote, Field, Input, Loading, Modal, Select, Tabs, Textarea } from '../components/ui'
import { all, changeStatus, duplicateEvent, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { EventPartner, EventRec, Organization, Task } from '../lib/types'
import { EVENT_STATUSES, TYPE_COLORS, statusColor } from '../lib/constants'
import { fmtDate, fmtTime, fromLocalInput, relLabel, toLocalInput } from '../lib/dates'
import { hasGiveback, metrics, money, num, pct } from '../lib/calc'

const TABS = ['Overview', 'Details', 'Tasks', 'Results', 'Partners & files', 'Activity', 'Emails']

export default function EventDetail() {
  const { id } = useParams<{ id: string }>()
  const nav = useNavigate()
  const [tab, setTab] = useState('Overview')
  const [error, setError] = useState<string | null>(null)
  const { data, reload, setData } = useLoad(async () => {
    const ev = must(await supabase.from('events').select('*').eq('id', id!).single()) as EventRec
    const tasks = must(await supabase.from('tasks').select('*').eq('event_id', id!).order('due_date', { ascending: true, nullsFirst: false }).order('sort')) as Task[]
    const partners = must(await supabase.from('event_partners').select('*').eq('event_id', id!)) as EventPartner[]
    const orgs = await all<Organization>('organizations', 'name', true)
    return { ev, tasks, partners, orgs }
  }, [id])
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [dupOpen, setDupOpen] = useState(false)
  const [newTask, setNewTask] = useState<Partial<Task> | null>(null)

  if (!data) return <Loading />
  const { ev, tasks, partners, orgs } = data
  const org = orgs.find((o) => o.id === ev.organization_id)
  const m = metrics(ev)
  const open = tasks.filter((t) => !t.done)
  const editing = draft ?? (ev as EventDraft)

  async function setStatus(s: string) {
    setError(null)
    const msg = await changeStatus(ev, s)
    if (msg) setError(msg)
    reload()
  }
  async function save() {
    try {
      const row = toRow(editing)
      delete row.status // status is changed with the selector above, never from a stale draft
      delete row.booked_on
      must(await supabase.from('events').update(row).eq('id', ev.id))
      setDraft(null)
      setError(null)
      await reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function remove() {
    if (!confirm(`Delete "${ev.title}" and all its tasks? This can't be undone.`)) return
    must(await supabase.from('events').delete().eq('id', ev.id))
    nav('/events')
  }

  const saveBar = draft && (
    <div className="sticky bottom-20 z-30 mt-4 flex justify-end gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 shadow md:bottom-4">
      <span className="mr-auto self-center text-sm text-amber-900">Unsaved changes</span>
      <Button onClick={() => setDraft(null)}>Discard</Button>
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </div>
  )

  return (
    <div>
      <div className="mb-4">
        <Link to="/events" className="text-xs text-stone-500 hover:underline">
          ← Events
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-serif text-2xl leading-tight">{ev.title}</h1>
            <div className="mt-1 flex flex-wrap gap-1">
              {ev.event_types.map((t) => (
                <Badge key={t} className={TYPE_COLORS[t]}>
                  {t}
                </Badge>
              ))}
            </div>
            <p className="mt-1 text-sm text-stone-600">
              {ev.start_at ? `${fmtDate(ev.start_at)} · ${fmtTime(ev.start_at)}${ev.end_at ? `–${fmtTime(ev.end_at)}` : ''} (${relLabel(ev.start_at)})` : 'No date yet'}
              {org && (
                <>
                  {' · '}
                  <Link className="text-amber-800 hover:underline" to={`/partners/${org.id}`}>
                    {org.name}
                  </Link>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select options={EVENT_STATUSES} value={ev.status} onChange={(e) => setStatus(e.target.value)} className={`!w-auto font-medium ${statusColor(ev.status)}`} />
          </div>
        </div>
      </div>
      <ErrorNote error={error} />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === 'Overview' && (
        <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          <div className="space-y-4 lg:col-span-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Mini label="Sales" value={money(m.totalSales)} sub={ev.sales_goal ? `goal ${money(ev.sales_goal)} · ${pct(m.goalAttainment)}` : undefined} />
              {hasGiveback(ev) && <Mini label={`Giveback (${m.pct}%)`} value={money(m.giveback ?? m.givebackEstimate)} sub={m.giveback == null ? 'projected' : undefined} />}
              <Mini label="SPT" value={money(m.spt, 2)} sub={ev.transactions ? `${ev.transactions} transactions` : undefined} />
              <Mini label="Attendance" value={num(ev.actual_attendance, 0)} sub={m.attendanceRate != null ? `${pct(m.attendanceRate)} of RSVPs` : ev.rsvp_count ? `${ev.rsvp_count} RSVPs` : undefined} />
            </div>
            <Card title={`Open tasks (${open.length})`} action={<Button size="sm" onClick={() => setTab('Tasks')}>All tasks</Button>}>
              <TaskListView tasks={open.slice(0, 8)} onChanged={reload} showEvent={false} empty="All tasks done 🎉" />
            </Card>
            <Card title="Key details">
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {(
                  [
                    ['Host / contact', [ev.host_name, ev.host_email, ev.host_phone].filter(Boolean).join(' · ')],
                    ['Location', ev.location_kind + (ev.venue_name ? ` · ${ev.venue_name}` : '') + (ev.after_hours ? ' · after hours' : '') + (ev.is_private ? ' · private' : '')],
                    ['Address', ev.venue_address],
                    ['Giveback code', ev.giveback_code],
                    ['Code valid', ev.giveback_valid_from ? `${fmtDate(ev.giveback_valid_from, 'MMM d')} – ${fmtDate(ev.giveback_valid_to, 'MMM d')}` : null],
                    ['Check', ev.donation_check_status],
                    ['Occasion', ev.occasion],
                    ['Stylist', ev.assigned_stylist],
                    ['Guests', ev.est_guests ?? ev.expected_attendance],
                    ['Staffing', ev.staffing],
                    ['Refreshments', ev.refreshments],
                    ['Raffle', ev.raffle_prizes],
                    ['Promotions', ev.promotions],
                    ['Vendors', ev.vendors],
                    ['Setup', ev.setup_time],
                    ['Parking', ev.parking_notes],
                    ['RSVP link', ev.rsvp_link],
                    ['Notes', ev.notes],
                  ] as [string, unknown][]
                )
                  .filter(([, v]) => v != null && v !== '')
                  .map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="text-xs text-stone-500">{k}</dt>
                      <dd className="break-words">{String(v).startsWith('http') ? <a className="text-amber-800 underline" href={String(v)} target="_blank" rel="noreferrer">{String(v)}</a> : String(v)}</dd>
                    </div>
                  ))}
              </dl>
              <Button size="sm" className="mt-3" onClick={() => setTab('Details')}>
                Edit details
              </Button>
            </Card>
          </div>
          <div className="space-y-4">
            <Card title="Actions">
              <div className="grid gap-2">
                <Link to={`/events/${ev.id}/memo`}>
                  <Button className="w-full">🖨 Printable team memo</Button>
                </Link>
                <Button onClick={() => setTab('Emails')}>✉ Write an email from a template</Button>
                <Button onClick={() => setDupOpen(true)}>⧉ Duplicate event</Button>
                <Button variant="danger" onClick={remove}>
                  Delete event
                </Button>
              </div>
            </Card>
            {partners.length > 0 && (
              <Card title="Partners">
                <ul className="space-y-1 text-sm">
                  {partners.map((p) => {
                    const o = orgs.find((x) => x.id === p.organization_id)
                    return (
                      <li key={p.id}>
                        <Link className="text-amber-800 hover:underline" to={`/partners/${p.organization_id}`}>
                          {o?.name}
                        </Link>
                        {p.role && <span className="text-stone-500"> · {p.role}</span>}
                      </li>
                    )
                  })}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}

      {tab === 'Details' && (
        <>
          <EventForm value={editing} onChange={setDraft} orgs={orgs} />
          {saveBar}
          {!draft && <p className="mt-3 text-xs text-stone-500">Changing the date moves every open task that's tied to the event date.</p>}
        </>
      )}

      {tab === 'Tasks' && (
        <Card title={`${open.length} open · ${tasks.length - open.length} done`} action={<Button size="sm" variant="primary" onClick={() => setNewTask({ event_id: ev.id })}>+ Task</Button>}>
          <TaskListView tasks={tasks} events={[ev]} onChanged={reload} showEvent={false} empty="No tasks. Add one, or delete and recreate the event to regenerate the checklist." />
          <TaskEditor task={newTask} events={[ev]} onClose={() => setNewTask(null)} onSaved={reload} />
        </Card>
      )}

      {tab === 'Results' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            <ResultsFields value={editing} onChange={setDraft} />
            {saveBar}
          </div>
          <Card title="Calculated" className="lg:sticky lg:top-6 lg:self-start">
            <Calc ev={editing as EventRec} />
          </Card>
        </div>
      )}

      {tab === 'Partners & files' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Participating partners">
            <PartnersEditor eventId={ev.id} partners={partners} orgs={orgs} onChanged={reload} />
          </Card>
          <Card title="Files & links">
            <Documents filter={{ event_id: ev.id }} />
          </Card>
        </div>
      )}

      {tab === 'Activity' && (
        <Card title="Communication log">
          <Interactions filter={{ event_id: ev.id }} />
        </Card>
      )}

      {tab === 'Emails' && (
        <Card title="Email from template">
          <TemplateUse ctx={{ event: ev, org }} to={ev.host_email || org?.email} />
        </Card>
      )}

      <DuplicateModal
        open={dupOpen}
        ev={ev}
        onClose={() => setDupOpen(false)}
        onDone={(newId) => {
          setDupOpen(false)
          setData(null)
          nav(`/events/${newId}`)
        }}
      />
    </div>
  )
}

function Mini({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3">
      <div className="text-[11px] uppercase tracking-wide text-stone-500">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
      {sub && <div className="text-xs text-stone-500">{sub}</div>}
    </div>
  )
}

function Calc({ ev }: { ev: EventRec }) {
  const m = metrics(ev)
  const rows: [string, string][] = [
    ['Total qualifying sales', money(m.totalSales, 2)],
    ['Goal attainment', pct(m.goalAttainment)],
    ...(hasGiveback(ev) ? ([[`Giveback (${m.pct}%)`, money(m.giveback, 2)]] as [string, string][]) : []),
    ['Sales per transaction (SPT)', money(m.spt, 2)],
    ['Units per transaction (UPT)', num(m.upt, 2)],
    ['Attendance vs RSVPs', pct(m.attendanceRate)],
    ['Conversion', pct(m.conversion)],
    ['Expenses + fees', money(m.totalCost, 2)],
    ['Net after costs' + (hasGiveback(ev) ? ' & giveback' : ''), money(m.net, 2)],
  ]
  return (
    <dl className="space-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2">
          <dt className="text-stone-500">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function PartnersEditor({ eventId, partners, orgs, onChanged }: { eventId: string; partners: EventPartner[]; orgs: Organization[]; onChanged: () => void }) {
  const [org, setOrg] = useState('')
  const [role, setRole] = useState('')
  const [resp, setResp] = useState('')
  async function add() {
    if (!org) return
    must(await supabase.from('event_partners').insert({ event_id: eventId, organization_id: org, role: role || null, responsibilities: resp || null }))
    setOrg('')
    setRole('')
    setResp('')
    onChanged()
  }
  async function remove(id: string) {
    must(await supabase.from('event_partners').delete().eq('id', id))
    onChanged()
  }
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-stone-100">
        {partners.map((p) => (
          <li key={p.id} className="flex items-start gap-2 py-2 text-sm">
            <div className="flex-1">
              <Link className="font-medium text-amber-800 hover:underline" to={`/partners/${p.organization_id}`}>
                {orgs.find((o) => o.id === p.organization_id)?.name}
              </Link>
              {p.role && <span className="text-stone-500"> · {p.role}</span>}
              {p.responsibilities && <p className="text-xs text-stone-600">{p.responsibilities}</p>}
            </div>
            <button className="text-stone-400 hover:text-red-600" onClick={() => remove(p.id)}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      <div className="space-y-2 rounded-lg bg-stone-50 p-3">
        <Select placeholder="Add a partner…" options={orgs.map((o) => ({ value: o.id, label: o.name }))} value={org} onChange={(e) => setOrg(e.target.value)} />
        <Input placeholder="Role (co-host, vendor, nonprofit…)" value={role} onChange={(e) => setRole(e.target.value)} />
        <Textarea rows={2} placeholder="Responsibilities" value={resp} onChange={(e) => setResp(e.target.value)} />
        <Button size="sm" onClick={add}>
          Add partner
        </Button>
        <p className="text-xs text-stone-500">
          Not in the list? <Link className="underline" to="/partners">Add them to Partners</Link> first.
        </p>
      </div>
    </div>
  )
}

function DuplicateModal({ open, ev, onClose, onDone }: { open: boolean; ev: EventRec; onClose: () => void; onDone: (id: string) => void }) {
  const [start, setStart] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function go() {
    setBusy(true)
    try {
      onDone(await duplicateEvent(ev, fromLocalInput(start || toLocalInput(ev.start_at))))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Duplicate event">
      <ErrorNote error={error} />
      <p className="mb-3 text-sm text-stone-600">Copies details, partners and the checklist (reset to not done). Results and giveback code are cleared.</p>
      <Field label="New date & time">
        <Input type="datetime-local" value={start || toLocalInput(ev.start_at)} onChange={(e) => setStart(e.target.value)} />
      </Field>
      <div className="mt-4 flex justify-end">
        <Button variant="primary" disabled={busy} onClick={go}>
          Duplicate
        </Button>
      </div>
    </Modal>
  )
}
