import { useCallback, useEffect, useState } from 'react'
import { addMonths, addYears, getDay, lastDayOfMonth, setDate, startOfMonth } from 'date-fns'
import { must, supabase } from './supabase'
import type { EventRec, EventSeries, Goal, Task, TaskTemplate } from './types'
import { DEFAULT_EMAIL_TEMPLATES, DEFAULT_TASK_TEMPLATES } from './defaults'
import { BOOKED_STATUSES, DEFAULT_GOALS } from './constants'
import { addDaysYmd, localDay, today, ymd } from './dates'

/** Load data with a reload() handle. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)
  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setData(await run())
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [run])
  useEffect(() => {
    reload()
  }, [reload])
  return { data, error, loading, reload, setData }
}

export async function all<T>(table: string, order = 'created_at', ascending = false): Promise<T[]> {
  return must(await supabase.from(table).select('*').order(order, { ascending }).limit(10000)) as T[]
}

/**
 * Seed checklist and email templates the first time a user signs in.
 * Safe if it runs twice at once (two devices, double sign-in event): unique
 * indexes plus "ignore duplicates" mean the second run adds nothing.
 */
export async function ensureDefaults(ownerId: string) {
  const { count } = await supabase.from('task_templates').select('id', { count: 'exact', head: true })
  if (!count) {
    const rows = Object.entries(DEFAULT_TASK_TEMPLATES).flatMap(([event_type, list]) =>
      list.map(([title, offset_days, priority, tag], i) => ({ owner_id: ownerId, event_type, title, offset_days, priority, tag: tag ?? null, sort: i })),
    )
    must(await supabase.from('task_templates').upsert(rows, { onConflict: 'owner_id,event_type,title', ignoreDuplicates: true }))
  }
  const t = await supabase.from('templates').select('id', { count: 'exact', head: true })
  if (!t.count)
    must(
      await supabase
        .from('templates')
        .upsert(DEFAULT_EMAIL_TEMPLATES.map((x) => ({ ...x, owner_id: ownerId })), { onConflict: 'owner_id,name', ignoreDuplicates: true }),
    )
}

/** Checklist rows for the chosen types, de-duplicated by title, minus disabled optional tags. */
export function planChecklist(templates: TaskTemplate[], types: string[], enabledTags: string[]) {
  const seen = new Set<string>()
  return templates
    .filter((t) => types.includes(t.event_type))
    .filter((t) => !t.tag || enabledTags.includes(t.tag))
    .sort((a, b) => a.offset_days - b.offset_days || a.sort - b.sort)
    .filter((t) => {
      const k = t.title.toLowerCase()
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
}

/** A task generated for a date already in the past is due today instead of instantly overdue. */
const notBeforeToday = (d: string) => (d < today() ? today() : d)

export async function createTasksFromTemplates(eventId: string, startAt: string | null, rows: TaskTemplate[]) {
  const day = localDay(startAt)
  const tasks = rows.map((t, i) => ({
    event_id: eventId,
    title: t.title,
    priority: t.priority,
    offset_days: t.offset_days,
    due_date: day ? notBeforeToday(addDaysYmd(day, t.offset_days)) : null,
    sort: i,
  }))
  if (tasks.length) must(await supabase.from('tasks').insert(tasks))
}

const RESULT_FIELDS: (keyof EventRec)[] = [
  'instore_sales', 'online_sales', 'transactions', 'units', 'visitors', 'actual_attendance', 'rsvp_count',
  'expenses', 'went_well', 'didnt_work', 'do_differently', 'customer_feedback', 'worth_repeating', 'rating',
  'donation_check_status', 'check_sent_date', 'giveback_code', 'giveback_valid_from', 'giveback_valid_to', 'booked_on',
]

/** Copy an event (details, partners, checklist) to a new date without results. */
export async function duplicateEvent(src: EventRec, newStart: string | null): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, created_at, ...rest } = src as EventRec & { owner_id?: string; updated_at?: string }
  const copy: Record<string, unknown> = { ...rest }
  delete copy.owner_id
  delete copy.updated_at
  for (const f of RESULT_FIELDS) copy[f] = null
  copy.new_partnership = false
  copy.title = `${src.title} (copy)`
  copy.status = 'Tentative'
  copy.lead_id = null
  copy.series_id = null
  if (src.start_at && newStart && src.end_at) {
    const dur = new Date(src.end_at).getTime() - new Date(src.start_at).getTime()
    copy.end_at = new Date(new Date(newStart).getTime() + dur).toISOString()
  } else copy.end_at = null
  copy.start_at = newStart
  const created = must(await supabase.from('events').insert(copy).select('id').single()) as { id: string }

  const tasks = must(await supabase.from('tasks').select('*').eq('event_id', id)) as Task[]
  const day = localDay(newStart)
  const newTasks = tasks.map((t) => ({
    event_id: created.id,
    title: t.title,
    priority: t.priority,
    assignee: t.assignee,
    notes: t.notes,
    sort: t.sort,
    offset_days: t.offset_days,
    due_date: t.offset_days != null && day ? notBeforeToday(addDaysYmd(day, t.offset_days)) : null,
  }))
  if (newTasks.length) must(await supabase.from('tasks').insert(newTasks))

  const partners = must(await supabase.from('event_partners').select('*').eq('event_id', id)) as Record<string, unknown>[]
  if (partners.length)
    must(
      await supabase.from('event_partners').insert(
        partners.map((p) => ({ event_id: created.id, organization_id: p.organization_id, role: p.role, responsibilities: p.responsibilities, cost: p.cost })),
      ),
    )
  return created.id
}

/** Status change with the rule that "Fully completed" needs every task done. */
export async function changeStatus(ev: EventRec, status: string): Promise<string | null> {
  if (status === 'Fully completed') {
    const open = must(await supabase.from('tasks').select('id').eq('event_id', ev.id).eq('done', false)) as unknown[]
    if (open.length) return `${open.length} task(s) are still open. Finish or remove them before marking this event fully completed.`
  }
  const patch: Partial<EventRec> = { status }
  if (BOOKED_STATUSES.includes(status) && !ev.booked_on) patch.booked_on = today()
  must(await supabase.from('events').update(patch).eq('id', ev.id))
  return null
}

/** Dates for a recurring series over the next `months` months. */
export function seriesDates(s: Pick<EventSeries, 'rule' | 'nth' | 'weekday'>, from: Date, months: number, anchorDay?: Date): Date[] {
  const out: Date[] = []
  if (s.rule === 'yearly') {
    if (!anchorDay) return out
    for (let y = 0; y <= Math.ceil(months / 12); y++) {
      const d = addYears(anchorDay, y)
      if (d >= from && d <= addMonths(from, months)) out.push(d)
    }
    return out
  }
  for (let i = 0; i < months; i++) {
    const m = startOfMonth(addMonths(from, i))
    let d: Date | null = null
    if (s.rule === 'monthly_nth_weekday' && s.nth != null && s.weekday != null) {
      const first = m
      const offset = (s.weekday - getDay(first) + 7) % 7
      const day = 1 + offset + (s.nth - 1) * 7
      if (s.nth === 5) {
        // "last" weekday of the month
        const last = lastDayOfMonth(m)
        d = setDate(m, last.getDate() - ((getDay(last) - s.weekday + 7) % 7))
      } else if (day <= lastDayOfMonth(m).getDate()) d = setDate(m, day)
    } else if (s.rule === 'monthly_day' && s.nth != null) {
      d = setDate(m, Math.min(s.nth, lastDayOfMonth(m).getDate()))
    }
    if (d && ymd(d) >= ymd(from)) out.push(d)
  }
  return out
}

function atTime(d: Date, time: string | null): string {
  const [h, m] = (time ?? '12:00').split(':').map(Number)
  const x = new Date(d)
  x.setHours(h, m, 0, 0)
  return x.toISOString()
}

/** Create placeholder events for a series for upcoming dates that don't exist yet. */
export async function generateSeriesEvents(s: EventSeries, months: number, templates: TaskTemplate[]): Promise<number> {
  const existing = must(await supabase.from('events').select('start_at').eq('series_id', s.id)) as { start_at: string | null }[]
  const have = new Set(existing.map((e) => localDay(e.start_at)))
  const dates = seriesDates(s, new Date(), months).filter((d) => !have.has(ymd(d)))
  for (const d of dates) {
    const start_at = atTime(d, s.start_time)
    const ev = must(
      await supabase
        .from('events')
        .insert({
          title: s.title,
          event_types: s.event_types,
          status: 'Outreach needed',
          series_id: s.id,
          start_at,
          end_at: s.end_time ? atTime(d, s.end_time) : null,
          notes: s.notes,
        })
        .select('id')
        .single(),
    ) as { id: string }
    await createTasksFromTemplates(ev.id, start_at, planChecklist(templates, s.event_types, []))
  }
  return dates.length
}

/** Target for a metric in a month; carries forward the latest earlier target. */
export function goalFor(goals: Goal[], metric: string, month: string): number | null {
  const g = goals
    .filter((x) => x.metric === metric && x.month <= month)
    .sort((a, b) => (a.month < b.month ? 1 : -1))[0]
  if (g) return Number(g.target)
  return DEFAULT_GOALS[metric] ?? null
}
