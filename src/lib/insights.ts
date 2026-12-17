import { addDays, addMonths, format, startOfMonth } from 'date-fns'
import { all } from './data'
import type { CalendarItem, Donation, EventRec, Goal, Interaction, Lead, Organization, Task } from './types'
import { BOOKED_STATUSES, COMPLETED_STATUSES, DONATION_OPEN, INACTIVE_STATUSES, NEEDS_RECAP_STATUSES, PRE_BOOKING_STATUSES } from './constants'
import { localDay, monthKey, today, ymd } from './dates'
import { needsFollowUp, partnerNeedsAttention } from './rules'
import { metrics } from './calc'

export interface Everything {
  events: EventRec[]
  tasks: Task[]
  leads: Lead[]
  orgs: Organization[]
  donations: Donation[]
  goals: Goal[]
  items: CalendarItem[]
  interactions: Interaction[]
}

export async function loadEverything(): Promise<Everything> {
  const [events, tasks, leads, orgs, donations, goals, items, interactions] = await Promise.all([
    all<EventRec>('events', 'start_at', true),
    all<Task>('tasks', 'due_date', true),
    all<Lead>('leads'),
    all<Organization>('organizations', 'name', true),
    all<Donation>('donations'),
    all<Goal>('goals', 'month', true),
    all<CalendarItem>('calendar_items', 'start_date', true),
    all<Interaction>('interactions', 'occurred_on', false),
  ])
  return { events, tasks, leads, orgs, donations, goals, items, interactions }
}

export const isColorBar = (e: EventRec) => e.event_types.includes('Color Bar Party')
const inMonth = (d: string | null | undefined, month: string) => !!d && d.slice(0, 7) === month.slice(0, 7)

/** Actual value of each goal metric for a month. */
export function monthActuals(x: Everything, month: string): Record<string, number> {
  const live = x.events.filter((e) => !INACTIVE_STATUSES.includes(e.status))
  const held = live.filter((e) => inMonth(localDay(e.start_at), month))
  const booked = live.filter((e) => BOOKED_STATUSES.includes(e.status) && inMonth(e.booked_on, month))
  const done = held.filter((e) => COMPLETED_STATUSES.includes(e.status))
  return {
    color_bar_booked: booked.filter(isColorBar).length,
    color_bar_completed: done.filter(isColorBar).length,
    events_booked: booked.length,
    events_completed: done.length,
    event_sales: held.reduce((a, e) => a + (metrics(e).totalSales ?? 0), 0),
    giveback: held.reduce((a, e) => a + (metrics(e).giveback ?? 0), 0),
    outreach: x.interactions.filter((i) => inMonth(i.occurred_on, month)).length,
  }
}

export function insights(x: Everything) {
  const t = today()
  const in7 = ymd(addDays(new Date(), 7))
  const in14 = ymd(addDays(new Date(), 14))
  const in30 = ymd(addDays(new Date(), 30))
  const open = x.tasks.filter((k) => !k.done)
  const live = x.events.filter((e) => !INACTIVE_STATUSES.includes(e.status))
  const day = (e: EventRec) => localDay(e.start_at) ?? ''

  const upcoming = live.filter((e) => day(e) >= t).sort((a, b) => day(a).localeCompare(day(b)))
  const next3 = [0, 1, 2].map((i) => {
    const m = startOfMonth(addMonths(new Date(), i))
    const key = format(m, 'yyyy-MM')
    const evs = live.filter((e) => day(e).startsWith(key))
    return {
      month: monthKey(m),
      label: format(m, 'MMMM'),
      booked: evs.filter((e) => BOOKED_STATUSES.includes(e.status)).length,
      tentative: evs.filter((e) => PRE_BOOKING_STATUSES.includes(e.status)).length,
      colorBar: evs.filter((e) => isColorBar(e) && BOOKED_STATUSES.includes(e.status)).length,
    }
  })

  return {
    upcoming,
    todayTasks: open.filter((k) => k.due_date === t),
    overdue: open.filter((k) => k.due_date && k.due_date < t),
    deadlines: open.filter((k) => k.due_date && k.due_date > t && k.due_date <= in7),
    followUpLeads: x.leads.filter(needsFollowUp),
    followUpOrgs: x.orgs.filter((o) => partnerNeedsAttention(o)),
    pendingDonations: x.donations.filter((d) => DONATION_OPEN.includes(d.status)).sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')),
    toFinalize: live.filter((e) => PRE_BOOKING_STATUSES.includes(e.status) && day(e) >= t && day(e) <= in30),
    needsRecap: x.events.filter((e) => NEEDS_RECAP_STATUSES.includes(e.status) || (day(e) && day(e) < t && BOOKED_STATUSES.slice(0, 3).includes(e.status))),
    needsPartner: live.filter((e) => e.series_id && !e.organization_id && day(e) >= t),
    soonEvents: upcoming.filter((e) => day(e) <= in14),
    donationsDueSoon: x.donations.filter((d) => DONATION_OPEN.includes(d.status) && d.deadline && d.deadline <= in14),
    next3,
  }
}
