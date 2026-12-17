import type { Donation, EventRec, Lead, Organization } from './types'
import { metrics, money, num, pct } from './calc'
import { fmtDate, fmtTime } from './dates'

export const MY_NAME_KEY = 'my_name'
export const getMyName = () => localStorage.getItem(MY_NAME_KEY) || ''

export interface MergeContext {
  event?: EventRec | null
  org?: Organization | null
  lead?: Lead | null
  donation?: Donation | null
}

export function mergeVars({ event, org, lead, donation }: MergeContext): Record<string, string> {
  const v: Record<string, string> = {
    my_name: getMyName(),
    organization: org?.name ?? donation?.org_name ?? lead?.name ?? '',
    contact_name:
      event?.host_name || org?.contact_name || lead?.contact_name || lead?.name || donation?.contact_name || 'there',
  }
  if (event) {
    const m = metrics(event)
    Object.assign(v, {
      event_title: event.title,
      event_types: event.event_types.join(', '),
      event_date: fmtDate(event.start_at, 'EEEE, MMMM d'),
      event_time: event.start_at ? `${fmtTime(event.start_at)}${event.end_at ? ` to ${fmtTime(event.end_at)}` : ''}` : '',
      venue_line: event.venue_name || event.venue_address ? ` at ${event.venue_name ?? ''} ${event.venue_address ?? ''}`.trimEnd() : '',
      venue: [event.venue_name, event.venue_address].filter(Boolean).join(', '),
      giveback_code: event.giveback_code ?? '',
      giveback_pct: String(m.pct),
      giveback_valid:
        event.giveback_valid_from || event.giveback_valid_to
          ? `${fmtDate(event.giveback_valid_from, 'MMM d')} to ${fmtDate(event.giveback_valid_to, 'MMM d')}`
          : '',
      giveback_amount: money(m.giveback, 2),
      total_sales: money(m.totalSales, 2),
      sales_goal: money(event.sales_goal),
      goal_attainment: pct(m.goalAttainment),
      transactions: num(event.transactions, 0),
      spt: money(m.spt, 2),
      upt: num(m.upt),
      est_guests: num(event.est_guests ?? event.expected_attendance, 0),
      rsvp_count: num(event.rsvp_count, 0),
      actual_attendance: num(event.actual_attendance, 0),
      staffing: event.staffing ?? '',
      refreshments: event.refreshments ?? '',
      promotions: event.promotions ?? '',
      went_well: event.went_well ?? '',
      didnt_work: event.didnt_work ?? '',
      do_differently: event.do_differently ?? '',
    })
  }
  return v
}

export function render(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => (k in vars ? vars[k] : `{{${k}}}`))
}

export const PLACEHOLDERS = [
  'my_name', 'contact_name', 'organization', 'event_title', 'event_types', 'event_date', 'event_time', 'venue',
  'giveback_code', 'giveback_pct', 'giveback_valid', 'giveback_amount', 'total_sales', 'sales_goal',
  'goal_attainment', 'transactions', 'spt', 'upt', 'est_guests', 'rsvp_count', 'actual_attendance',
  'went_well', 'didnt_work', 'do_differently',
]
