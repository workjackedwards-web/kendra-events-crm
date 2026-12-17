import type { EventRec } from './types'
import { DEFAULT_GIVEBACK_PCT, GIVEBACK_TYPES } from './constants'

const n = (v: number | null | undefined) => (typeof v === 'number' && !isNaN(v) ? v : 0)
const ratio = (a: number | null | undefined, b: number | null | undefined) =>
  a == null || !b ? null : a / b

export function hasGiveback(e: Pick<EventRec, 'event_types' | 'giveback_pct'>): boolean {
  return e.giveback_pct != null ? e.giveback_pct > 0 : e.event_types.some((t) => GIVEBACK_TYPES.includes(t))
}

export function givebackPct(e: Pick<EventRec, 'event_types' | 'giveback_pct'>): number {
  if (e.giveback_pct != null) return e.giveback_pct
  return hasGiveback(e) ? DEFAULT_GIVEBACK_PCT : 0
}

export function metrics(e: EventRec) {
  const hasSales = e.instore_sales != null || e.online_sales != null
  const total = n(e.instore_sales) + n(e.online_sales)
  const pct = givebackPct(e)
  const giveback = (total * pct) / 100
  const sales = hasSales ? total : null
  return {
    totalSales: sales,
    giveback: hasSales ? giveback : null,
    /** projected giveback from the sales goal, before results are in */
    givebackEstimate: e.sales_goal != null ? (e.sales_goal * pct) / 100 : null,
    goalAttainment: ratio(sales, e.sales_goal),
    spt: ratio(sales, e.transactions),
    upt: ratio(e.units, e.transactions),
    attendanceRate: ratio(e.actual_attendance, e.rsvp_count || e.expected_attendance || e.est_guests),
    conversion: ratio(e.transactions, e.visitors || e.actual_attendance),
    totalCost: n(e.expenses) + n(e.fees),
    net: sales == null ? null : sales - n(e.expenses) - n(e.fees) - (hasGiveback(e) ? giveback : 0),
    pct,
  }
}

export const money = (v: number | null | undefined, digits = 0) =>
  v == null ? '—' : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: digits, minimumFractionDigits: digits })
export const pct = (v: number | null | undefined) => (v == null ? '—' : `${Math.round(v * 100)}%`)
export const num = (v: number | null | undefined, digits = 1) =>
  v == null ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: digits })
