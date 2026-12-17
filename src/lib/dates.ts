import { addDays, differenceInCalendarDays, format, parseISO, startOfMonth } from 'date-fns'

export const today = () => format(new Date(), 'yyyy-MM-dd')
export const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
export const monthKey = (d: Date) => format(startOfMonth(d), 'yyyy-MM-dd')

/** Parse a date-only (yyyy-MM-dd) or timestamp string as a local Date. */
export function toDate(s: string | null | undefined): Date | null {
  if (!s) return null
  return parseISO(s)
}

/** Local calendar date (yyyy-MM-dd) of a timestamp. */
export function localDay(ts: string | null | undefined): string | null {
  const d = toDate(ts)
  return d ? ymd(d) : null
}

export function fmtDate(s: string | null | undefined, pattern = 'EEE, MMM d, yyyy'): string {
  const d = toDate(s)
  return d ? format(d, pattern) : ''
}
export const fmtShort = (s: string | null | undefined) => fmtDate(s, 'MMM d')
export const fmtTime = (s: string | null | undefined) => {
  const d = toDate(s)
  return d ? format(d, 'h:mm a') : ''
}

export function daysFromToday(s: string | null | undefined): number | null {
  const d = toDate(s)
  return d ? differenceInCalendarDays(d, new Date()) : null
}

export function addDaysYmd(s: string, n: number): string {
  return ymd(addDays(parseISO(s), n))
}

/** For <input type="datetime-local"> */
export function toLocalInput(ts: string | null | undefined): string {
  const d = toDate(ts)
  return d ? format(d, "yyyy-MM-dd'T'HH:mm") : ''
}
export function fromLocalInput(v: string): string | null {
  return v ? new Date(v).toISOString() : null
}

export function relLabel(s: string | null | undefined): string {
  const n = daysFromToday(s)
  if (n === null) return ''
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}
