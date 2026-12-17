import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { Button, Card, ErrorNote, Field, Input, Loading, Modal, PageHeader, Select, Textarea, cx } from '../components/ui'
import { all, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { CalendarItem, EventRec, Task } from '../lib/types'
import { BOOKED_STATUSES, CALENDAR_KINDS, INACTIVE_STATUSES, NEEDS_RECAP_STATUSES } from '../lib/constants'
import { fmtDate, fmtTime, localDay, today, ymd } from '../lib/dates'

type Entry = { key: string; label: string; cls: string; to?: string; item?: CalendarItem; time?: string }

const kindCls: Record<string, string> = {
  Meeting: 'bg-sky-100 text-sky-900',
  'Store promotion': 'bg-fuchsia-100 text-fuchsia-900',
  Deadline: 'bg-red-100 text-red-900',
  Unavailable: 'bg-stone-300 text-stone-700',
  'Office day': 'bg-indigo-50 text-indigo-900',
}

function eventCls(e: EventRec) {
  if (e.series_id && !e.organization_id && !BOOKED_STATUSES.includes(e.status)) return 'bg-orange-100 text-orange-900 border border-dashed border-orange-400'
  if (NEEDS_RECAP_STATUSES.includes(e.status) || e.status === 'Fully completed') return 'bg-stone-100 text-stone-600'
  if (BOOKED_STATUSES.includes(e.status)) return 'bg-emerald-600 text-white'
  return 'bg-amber-100 text-amber-900 border border-amber-300'
}

export default function CalendarPage() {
  const nav = useNavigate()
  const [cursor, setCursor] = useState(startOfMonth(new Date()))
  const [selected, setSelected] = useState(today())
  const [showTasks, setShowTasks] = useState(true)
  const [editing, setEditing] = useState<Partial<CalendarItem> | null>(null)
  const { data, reload } = useLoad(async () => ({
    events: await all<EventRec>('events', 'start_at', true),
    tasks: (must(await supabase.from('tasks').select('*').eq('done', false)) as Task[]),
    items: await all<CalendarItem>('calendar_items', 'start_date', true),
  }))

  const byDay = useMemo(() => {
    const m = new Map<string, Entry[]>()
    const push = (d: string, e: Entry) => m.set(d, [...(m.get(d) ?? []), e])
    if (!data) return m
    for (const e of data.events) {
      if (e.status === 'Cancelled') continue
      const d = localDay(e.start_at)
      if (!d) continue
      const needsPartner = e.series_id && !e.organization_id
      push(d, { key: e.id, label: `${e.title}${needsPartner ? ' · needs partner' : ''}`, cls: eventCls(e), to: `/events/${e.id}`, time: fmtTime(e.start_at) })
      if (e.promo_start && e.promo_end) {
        for (const day of eachDayOfInterval({ start: new Date(e.promo_start + 'T00:00'), end: new Date(e.promo_end + 'T00:00') }))
          if (ymd(day) !== d) push(ymd(day), { key: e.id + ymd(day), label: `Promo: ${e.title}`, cls: kindCls['Store promotion'], to: `/events/${e.id}` })
      }
    }
    for (const i of data.items) {
      const end = i.end_date && i.end_date > i.start_date ? i.end_date : i.start_date
      for (const day of eachDayOfInterval({ start: new Date(i.start_date + 'T00:00'), end: new Date(end + 'T00:00') }))
        push(ymd(day), { key: i.id + ymd(day), label: i.title, cls: kindCls[i.kind] ?? 'bg-stone-100', item: i, time: i.start_time?.slice(0, 5) })
    }
    if (showTasks) {
      const evTitle = new Map(data.events.map((e) => [e.id, e.title]))
      for (const t of data.tasks) {
        if (!t.due_date) continue
        push(t.due_date, {
          key: t.id,
          label: `☐ ${t.title}${t.event_id ? ` (${evTitle.get(t.event_id)})` : ''}`,
          cls: cx('bg-white text-stone-700 border border-stone-200', t.due_date < today() && 'text-red-700'),
          to: t.event_id ? `/events/${t.event_id}` : '/tasks',
        })
      }
    }
    return m
  }, [data, showTasks])

  if (!data) return <Loading />
  const days = eachDayOfInterval({ start: startOfWeek(cursor), end: endOfWeek(endOfMonth(cursor)) })
  const t = today()
  const selectedEntries = byDay.get(selected) ?? []

  // months in the next 6 with a recurring event still lacking a partner
  const gaps = data.events
    .filter((e) => e.series_id && !e.organization_id && !INACTIVE_STATUSES.includes(e.status) && (localDay(e.start_at) ?? '') >= t)
    .slice(0, 6)

  const open = (e: Entry) => (e.item ? setEditing(e.item) : e.to && nav(e.to))

  return (
    <div>
      <PageHeader
        title="Calendar"
        actions={
          <>
            <Link to="/plan">
              <Button>Week plan</Button>
            </Link>
            <Button variant="primary" onClick={() => setEditing({ kind: 'Meeting', start_date: selected })}>
              + Meeting / date
            </Button>
          </>
        }
      />
      {gaps.length > 0 && (
        <div className="mb-4 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">
          <b>Still need a partner:</b>{' '}
          {gaps.map((e, i) => (
            <span key={e.id}>
              {i > 0 && ', '}
              <Link className="underline" to={`/events/${e.id}`}>
                {e.title} {fmtDate(e.start_at, 'MMM d')}
              </Link>
            </span>
          ))}
        </div>
      )}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Button size="sm" onClick={() => setCursor(addMonths(cursor, -1))}>
            ‹
          </Button>
          <Button size="sm" onClick={() => setCursor(startOfMonth(new Date()))}>
            Today
          </Button>
          <Button size="sm" onClick={() => setCursor(addMonths(cursor, 1))}>
            ›
          </Button>
          <h2 className="ml-2 font-serif text-xl">{format(cursor, 'MMMM yyyy')}</h2>
        </div>
        <label className="flex items-center gap-1.5 text-xs text-stone-600">
          <input type="checkbox" checked={showTasks} onChange={(e) => setShowTasks(e.target.checked)} /> Task deadlines
        </label>
      </div>
      <div className="mb-2 flex flex-wrap gap-2 text-[11px]">
        <span className="rounded bg-emerald-600 px-1.5 text-white">Confirmed</span>
        <span className="rounded border border-amber-300 bg-amber-100 px-1.5">Tentative / in progress</span>
        <span className="rounded border border-dashed border-orange-400 bg-orange-100 px-1.5">Needs partner</span>
        {Object.entries(kindCls).map(([k, c]) => (
          <span key={k} className={cx('rounded px-1.5', c)}>
            {k}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-stone-200 bg-stone-200 text-xs" style={{ gap: 1 }}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="bg-stone-50 py-1 text-center font-medium text-stone-500">
            {d}
          </div>
        ))}
        {days.map((d) => {
          const k = ymd(d)
          const entries = byDay.get(k) ?? []
          return (
            <button
              key={k}
              onClick={() => setSelected(k)}
              className={cx('flex min-h-16 flex-col items-stretch bg-white p-1 text-left sm:min-h-28', !isSameMonth(d, cursor) && 'bg-stone-50 text-stone-400', selected === k && 'ring-2 ring-inset ring-amber-500')}
            >
              <span className={cx('mb-0.5 self-start rounded-full px-1.5', k === t && 'bg-amber-600 text-white')}>{d.getDate()}</span>
              <div className="hidden space-y-0.5 sm:block">
                {entries.slice(0, 4).map((e) => (
                  <div key={e.key} className={cx('truncate rounded px-1 py-px text-[10px]', e.cls)}>
                    {e.label}
                  </div>
                ))}
                {entries.length > 4 && <div className="text-[10px] text-stone-500">+{entries.length - 4} more</div>}
              </div>
              <div className="flex flex-wrap gap-0.5 sm:hidden">
                {entries.slice(0, 5).map((e) => (
                  <span key={e.key} className={cx('h-1.5 w-1.5 rounded-full', e.cls.split(' ')[0])} />
                ))}
              </div>
            </button>
          )
        })}
      </div>
      <Card title={fmtDate(selected, 'EEEE, MMMM d')} className="mt-4" action={<Button size="sm" onClick={() => nav(`/events/new`, { state: { draft: { start_at: new Date(selected + 'T18:00').toISOString() } } })}>+ Event this day</Button>}>
        {selectedEntries.length === 0 ? (
          <p className="text-sm text-stone-400">Nothing scheduled.</p>
        ) : (
          <ul className="space-y-1.5">
            {selectedEntries.map((e) => (
              <li key={e.key}>
                <button onClick={() => open(e)} className={cx('w-full rounded-lg px-2.5 py-1.5 text-left text-sm', e.cls)}>
                  {e.time && <span className="mr-2 opacity-75">{e.time}</span>}
                  {e.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <ItemEditor item={editing} onClose={() => setEditing(null)} onSaved={reload} />
    </div>
  )
}

function ItemEditor({ item, onClose, onSaved }: { item: Partial<CalendarItem> | null; onClose: () => void; onSaved: () => void }) {
  if (!item) return null
  return <ItemEditorInner key={item.id ?? 'new'} item={item} onClose={onClose} onSaved={onSaved} />
}
function ItemEditorInner({ item, onClose, onSaved }: { item: Partial<CalendarItem>; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState(item)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof CalendarItem, v: string) => setD({ ...d, [k]: v || null })
  async function save() {
    if (!d.title || !d.start_date) return setError('Title and date are required.')
    const row = { kind: d.kind, title: d.title, start_date: d.start_date, end_date: d.end_date || null, start_time: d.start_time || null, notes: d.notes || null }
    const res = d.id ? await supabase.from('calendar_items').update(row).eq('id', d.id) : await supabase.from('calendar_items').insert(row)
    if (res.error) return setError(res.error.message)
    onSaved()
    onClose()
  }
  async function remove() {
    must(await supabase.from('calendar_items').delete().eq('id', d.id!))
    onSaved()
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={d.id ? 'Edit calendar item' : 'Add to calendar'}>
      <ErrorNote error={error} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kind" className="col-span-2">
          <Select options={CALENDAR_KINDS} value={d.kind ?? 'Meeting'} onChange={(e) => set('kind', e.target.value)} />
        </Field>
        <Field label="Title" className="col-span-2">
          <Input autoFocus value={d.title ?? ''} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <Field label="Date">
          <Input type="date" value={d.start_date ?? ''} onChange={(e) => set('start_date', e.target.value)} />
        </Field>
        <Field label="Through (optional)">
          <Input type="date" value={d.end_date ?? ''} onChange={(e) => set('end_date', e.target.value)} />
        </Field>
        <Field label="Time (optional)">
          <Input type="time" value={d.start_time?.slice(0, 5) ?? ''} onChange={(e) => set('start_time', e.target.value)} />
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
      <div className="mt-4 flex justify-between">
        {d.id ? (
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
    </Modal>
  )
}
