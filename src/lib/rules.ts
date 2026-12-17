import type { Lead, Organization } from './types'
import { LEAD_CLOSED, NUDGE_AFTER_DAYS, RECONNECT_AFTER_DAYS } from './constants'
import { daysFromToday, today } from './dates'

/** A lead needs attention when it's new, flagged, past its follow-up date, or unanswered for a few days. */
export function needsFollowUp(l: Lead): boolean {
  if (LEAD_CLOSED.includes(l.status)) return false
  if (l.status === 'Follow-up needed' || l.status === 'New') return true
  if (l.next_follow_up && l.next_follow_up <= today()) return true
  const since = daysFromToday(l.last_contacted)
  return !l.next_follow_up && ['Contacted', 'Awaiting response'].includes(l.status) && since != null && -since >= NUDGE_AFTER_DAYS
}

/** Partners with a due follow-up, or past/active partners not contacted in a while. */
export function partnerNeedsAttention(o: Organization): string | null {
  if (o.relationship_status === 'Do not pursue') return null
  if (o.next_follow_up && o.next_follow_up <= today()) return 'Follow-up due'
  const since = daysFromToday(o.last_contacted)
  if (['Active partner', 'Past partner'].includes(o.relationship_status) && (since == null || -since > RECONNECT_AFTER_DAYS)) return 'Reconnect'
  return null
}
