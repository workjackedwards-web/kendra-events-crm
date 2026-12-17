import { useEffect, useState } from 'react'
import { addMonths, format, startOfMonth } from 'date-fns'
import { Button, Card, Chips, ErrorNote, Field, Input, Loading, PageHeader, Select, Tabs } from '../components/ui'
import { all, generateSeriesEvents, goalFor, seriesDates, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { EventSeries, Goal, TaskTemplate } from '../lib/types'
import { CHECKLIST_TAGS, EVENT_TYPES, GOAL_METRICS, PRIORITIES, TYPE_COLORS } from '../lib/constants'
import { DEFAULT_TASK_TEMPLATES } from '../lib/defaults'
import { MY_NAME_KEY, getMyName } from '../lib/merge'
import { monthKey } from '../lib/dates'
import { download } from '../lib/csv'

export default function Settings() {
  const [tab, setTab] = useState('Goals')
  return (
    <div>
      <PageHeader title="Settings" />
      <Tabs tabs={['Goals', 'Checklists', 'Recurring events', 'Backup', 'Account']} value={tab} onChange={setTab} />
      {tab === 'Goals' && <Goals />}
      {tab === 'Checklists' && <Checklists />}
      {tab === 'Recurring events' && <Series />}
      {tab === 'Backup' && <Backup />}
      {tab === 'Account' && <Account />}
    </div>
  )
}

function Goals() {
  const { data, reload } = useLoad(() => all<Goal>('goals', 'month', true))
  const [month, setMonth] = useState(monthKey(new Date()))
  const [vals, setVals] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (!data) return
    setVals(Object.fromEntries(GOAL_METRICS.map((g) => [g.key, goalFor(data, g.key, month)?.toString() ?? ''])))
  }, [data, month])
  if (!data) return <Loading />
  const months = Array.from({ length: 15 }, (_, i) => monthKey(addMonths(startOfMonth(new Date()), i - 3)))

  async function save() {
    const { data: u } = await supabase.auth.getUser()
    const rows = GOAL_METRICS.filter((g) => vals[g.key] !== '').map((g) => ({ owner_id: u.user!.id, month, metric: g.key, target: Number(vals[g.key]) }))
    must(await supabase.from('goals').upsert(rows, { onConflict: 'owner_id,month,metric' }))
    const cleared = GOAL_METRICS.filter((g) => vals[g.key] === '').map((g) => g.key)
    if (cleared.length) must(await supabase.from('goals').delete().eq('month', month).in('metric', cleared))
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
    reload()
  }
  return (
    <Card title="Monthly goals">
      <p className="mb-3 text-sm text-stone-500">Goals carry forward: a target you set applies to later months until you change it.</p>
      <Field label="Month" className="mb-4 max-w-xs">
        <Select options={months.map((m) => ({ value: m, label: format(new Date(m + 'T00:00'), 'MMMM yyyy') }))} value={month} onChange={(e) => setMonth(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        {GOAL_METRICS.map((g) => (
          <Field key={g.key} label={g.label + (g.money ? ' ($)' : '')}>
            <Input type="number" inputMode="decimal" value={vals[g.key] ?? ''} placeholder="No goal" onChange={(e) => setVals({ ...vals, [g.key]: e.target.value })} />
          </Field>
        ))}
      </div>
      <Button variant="primary" className="mt-4" onClick={save}>
        {saved ? 'Saved ✓' : 'Save goals'}
      </Button>
    </Card>
  )
}

function Checklists() {
  const { data, reload } = useLoad(() => all<TaskTemplate>('task_templates', 'offset_days', true))
  const [type, setType] = useState<string>(EVENT_TYPES[0])
  const [title, setTitle] = useState('')
  const [offset, setOffset] = useState('-7')
  if (!data) return <Loading />
  const rows = data.filter((t) => t.event_type === type).sort((a, b) => a.offset_days - b.offset_days || a.sort - b.sort)

  async function update(id: string, patch: Partial<TaskTemplate>) {
    must(await supabase.from('task_templates').update(patch).eq('id', id))
    reload()
  }
  async function add() {
    if (!title) return
    const res = await supabase.from('task_templates').insert({ event_type: type, title, offset_days: Number(offset) || 0, priority: 'Medium', sort: rows.length })
    if (res.error) return alert(res.error.code === '23505' ? 'That task is already on this checklist.' : res.error.message)
    setTitle('')
    reload()
  }
  async function remove(id: string) {
    must(await supabase.from('task_templates').delete().eq('id', id))
    reload()
  }
  async function reset() {
    if (!confirm(`Replace the ${type} checklist with the original default?`)) return
    must(await supabase.from('task_templates').delete().eq('event_type', type))
    must(
      await supabase
        .from('task_templates')
        .insert(DEFAULT_TASK_TEMPLATES[type].map(([title, offset_days, priority, tag], i) => ({ event_type: type, title, offset_days, priority, tag: tag ?? null, sort: i }))),
    )
    reload()
  }
  const tagOpts = [{ value: '', label: 'Always' }, ...Object.entries(CHECKLIST_TAGS).map(([value, label]) => ({ value, label: `Only with ${label.toLowerCase()}` }))]

  return (
    <Card title="Checklist templates" action={<Button size="sm" onClick={reset}>Reset to default</Button>}>
      <p className="mb-3 text-sm text-stone-500">
        These tasks are created automatically for new events of each type. "Days" is relative to the event date (−14 = two weeks before). Changes apply to new events only.
      </p>
      <Select className="mb-4 max-w-xs" options={EVENT_TYPES} value={type} onChange={(e) => setType(e.target.value)} />
      <ul className="divide-y divide-stone-100">
        {rows.map((r) => (
          <li key={r.id} className="grid grid-cols-[1fr_auto] gap-2 py-2 sm:grid-cols-[1fr_80px_110px_190px_auto] sm:items-center">
            <Input defaultValue={r.title} onBlur={(e) => e.target.value !== r.title && update(r.id, { title: e.target.value })} />
            <button className="text-stone-400 hover:text-red-600 sm:order-last" onClick={() => remove(r.id)} aria-label="Remove">
              ✕
            </button>
            <Input type="number" defaultValue={r.offset_days} title="Days relative to event" onBlur={(e) => Number(e.target.value) !== r.offset_days && update(r.id, { offset_days: Number(e.target.value) })} />
            <Select options={PRIORITIES} value={r.priority} onChange={(e) => update(r.id, { priority: e.target.value })} />
            <Select options={tagOpts} value={r.tag ?? ''} onChange={(e) => update(r.id, { tag: e.target.value || null })} />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <Input placeholder="New task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input type="number" className="!w-24" value={offset} onChange={(e) => setOffset(e.target.value)} title="Days relative to event" />
        <Button onClick={add}>Add</Button>
      </div>
    </Card>
  )
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const NTH = ['1st', '2nd', '3rd', '4th', 'Last']

function Series() {
  const { data, reload } = useLoad(async () => ({ series: await all<EventSeries>('event_series'), templates: await all<TaskTemplate>('task_templates', 'sort', true) }))
  const [d, setD] = useState<Partial<EventSeries>>({ title: 'Second Sunday on King', event_types: ['Second Sunday'], rule: 'monthly_nth_weekday', nth: 2, weekday: 0, start_time: '12:00', end_time: '17:00' })
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!data) return <Loading />

  async function create() {
    if (!d.title || !d.event_types?.length) return setError('Title and type are required.')
    const s = must(await supabase.from('event_series').insert(d).select().single()) as EventSeries
    const n = await generateSeriesEvents(s, 12, data!.templates)
    setMsg(`Created "${s.title}" with ${n} upcoming dates.`)
    setError(null)
    reload()
  }
  async function extend(s: EventSeries) {
    const n = await generateSeriesEvents(s, 12, data!.templates)
    setMsg(n ? `Added ${n} more dates for ${s.title}.` : `${s.title} already has the next 12 months.`)
  }
  async function remove(s: EventSeries) {
    if (!confirm(`Delete the "${s.title}" series? Existing events are kept.`)) return
    must(await supabase.from('event_series').delete().eq('id', s.id))
    reload()
  }
  const preview = d.rule && d.rule !== 'yearly' ? seriesDates(d as EventSeries, new Date(), 4) : []

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Recurring series">
        {msg && <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</div>}
        {data.series.length === 0 ? (
          <p className="text-sm text-stone-400">None yet.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {data.series.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
                <div className="flex-1">
                  <div className="font-medium">{s.title}</div>
                  <div className="text-xs text-stone-500">
                    {s.rule === 'monthly_nth_weekday' ? `${NTH[(s.nth ?? 1) - 1]} ${WEEKDAYS[s.weekday ?? 0]} monthly` : s.rule === 'monthly_day' ? `Day ${s.nth} monthly` : 'Yearly'}
                  </div>
                </div>
                <Button size="sm" onClick={() => extend(s)}>
                  Fill next 12 months
                </Button>
                <button className="text-stone-400 hover:text-red-600" onClick={() => remove(s)}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-stone-500">
          Each date becomes an event with status "Outreach needed" and its checklist. Dates without a partner are flagged on the dashboard and calendar. For a once-a-year partnership, open last year's event and use Duplicate.
        </p>
      </Card>
      <Card title="New monthly series">
        <ErrorNote error={error} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" className="sm:col-span-2">
            <Input value={d.title ?? ''} onChange={(e) => setD({ ...d, title: e.target.value })} />
          </Field>
          <Field div label="Types" className="sm:col-span-2">
            <Chips options={EVENT_TYPES} value={d.event_types ?? []} onChange={(v) => setD({ ...d, event_types: v })} colors={TYPE_COLORS} />
          </Field>
          <Field label="Repeats">
            <Select options={[{ value: 'monthly_nth_weekday', label: 'Nth weekday of month' }, { value: 'monthly_day', label: 'Same day each month' }]} value={d.rule} onChange={(e) => setD({ ...d, rule: e.target.value as EventSeries['rule'] })} />
          </Field>
          {d.rule === 'monthly_nth_weekday' ? (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Which">
                <Select options={NTH.map((n, i) => ({ value: String(i + 1), label: n }))} value={String(d.nth ?? 2)} onChange={(e) => setD({ ...d, nth: Number(e.target.value) })} />
              </Field>
              <Field label="Day">
                <Select options={WEEKDAYS.map((w, i) => ({ value: String(i), label: w }))} value={String(d.weekday ?? 0)} onChange={(e) => setD({ ...d, weekday: Number(e.target.value) })} />
              </Field>
            </div>
          ) : (
            <Field label="Day of month">
              <Input type="number" min={1} max={31} value={d.nth ?? 1} onChange={(e) => setD({ ...d, nth: Number(e.target.value) })} />
            </Field>
          )}
          <Field label="Starts">
            <Input type="time" value={d.start_time ?? ''} onChange={(e) => setD({ ...d, start_time: e.target.value })} />
          </Field>
          <Field label="Ends">
            <Input type="time" value={d.end_time ?? ''} onChange={(e) => setD({ ...d, end_time: e.target.value })} />
          </Field>
        </div>
        {preview.length > 0 && <p className="mt-3 text-xs text-stone-500">Next dates: {preview.map((p) => format(p, 'MMM d')).join(', ')}…</p>}
        <Button variant="primary" className="mt-4" onClick={create}>
          Create & add next 12 months
        </Button>
      </Card>
    </div>
  )
}

const TABLES = ['organizations', 'event_series', 'leads', 'events', 'event_partners', 'tasks', 'task_templates', 'donations', 'interactions', 'calendar_items', 'goals', 'documents', 'templates']

function Backup() {
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  async function backup() {
    const out: Record<string, unknown[]> = {}
    for (const t of TABLES) out[t] = must(await supabase.from(t).select('*').limit(100000)) as unknown[]
    download(`events-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ version: 1, exported_at: new Date().toISOString(), data: out }, null, 2), 'application/json')
    localStorage.setItem('last_backup', new Date().toISOString())
    setMsg('Backup downloaded. Keep it somewhere safe (e.g. iCloud Drive or OneDrive).')
  }
  async function restore(file: File) {
    setError(null)
    try {
      const json = JSON.parse(await file.text()) as { data: Record<string, Record<string, unknown>[]> }
      if (!confirm('Restore this backup? Records with the same ID are overwritten; nothing is deleted.')) return
      const { data: u } = await supabase.auth.getUser()
      let n = 0
      // leads reference events and vice versa: insert leads without event_id first, then patch
      const leadEvents = (json.data.leads ?? []).map((l) => ({ id: l.id, event_id: l.event_id }))
      for (const t of TABLES) {
        let rows = (json.data[t] ?? []).map((r) => ({ ...r, owner_id: u.user!.id }))
        if (t === 'leads') rows = rows.map((r) => ({ ...r, event_id: null }))
        for (let i = 0; i < rows.length; i += 500) {
          must(await supabase.from(t).upsert(rows.slice(i, i + 500)))
        }
        n += rows.length
      }
      for (const l of leadEvents.filter((l) => l.event_id)) await supabase.from('leads').update({ event_id: l.event_id }).eq('id', l.id as string)
      setMsg(`Restored ${n} records.`)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const last = localStorage.getItem('last_backup')
  return (
    <Card title="Data backup">
      <ErrorNote error={error} />
      {msg && <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</div>}
      <p className="mb-3 text-sm text-stone-600">
        Your data lives in the cloud database. Download a full copy every month or so as an extra safety net. Uploaded files (photos, receipts) are not included; links are.
      </p>
      {last && <p className="mb-3 text-xs text-stone-500">Last backup from this device: {format(new Date(last), 'MMM d, yyyy')}</p>}
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={backup}>
          Download full backup
        </Button>
        <label className="inline-flex cursor-pointer items-center rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-stone-50">
          Restore from file…
          <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        </label>
      </div>
    </Card>
  )
}

function Account() {
  const [name, setName] = useState(getMyName())
  const [saved, setSaved] = useState(false)
  async function save() {
    localStorage.setItem(MY_NAME_KEY, name)
    await supabase.auth.updateUser({ data: { name } })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }
  return (
    <Card title="Account">
      <Field label="Your name (used to sign emails)" className="max-w-sm">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" onClick={save}>
          {saved ? 'Saved ✓' : 'Save'}
        </Button>
        <Button onClick={() => supabase.auth.signOut()}>Sign out</Button>
      </div>
      <p className="mt-6 text-xs text-stone-500">Tip: on iPhone, open this site in Safari → Share → Add to Home Screen to use it like an app.</p>
    </Card>
  )
}
