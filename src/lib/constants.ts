export const EVENT_TYPES = [
  'KGB In-Store',
  'KGB Off-Site',
  'Color Bar Party',
  'Private Shopping',
  'Off-Site Pop-Up',
  'Community Partnership',
  'Second Sunday',
  'Corporate',
] as const

export const TYPE_COLORS: Record<string, string> = {
  'KGB In-Store': 'bg-rose-100 text-rose-800',
  'KGB Off-Site': 'bg-pink-100 text-pink-800',
  'Color Bar Party': 'bg-violet-100 text-violet-800',
  'Private Shopping': 'bg-sky-100 text-sky-800',
  'Off-Site Pop-Up': 'bg-teal-100 text-teal-800',
  'Community Partnership': 'bg-emerald-100 text-emerald-800',
  'Second Sunday': 'bg-amber-100 text-amber-800',
  Corporate: 'bg-slate-200 text-slate-800',
}

export const EVENT_STATUSES = [
  'Idea',
  'Outreach needed',
  'Outreach sent',
  'Awaiting response',
  'In discussion',
  'Tentative',
  'Confirmed',
  'In planning',
  'Ready for event',
  'Event completed',
  'Results pending',
  'Recap pending',
  'Fully completed',
  'On hold',
  'Cancelled',
] as const

/** Statuses that count as "booked" (confirmed or later, not cancelled). */
export const BOOKED_STATUSES = [
  'Confirmed',
  'In planning',
  'Ready for event',
  'Event completed',
  'Results pending',
  'Recap pending',
  'Fully completed',
]
export const COMPLETED_STATUSES = ['Event completed', 'Results pending', 'Recap pending', 'Fully completed']
export const NEEDS_RECAP_STATUSES = ['Event completed', 'Results pending', 'Recap pending']
export const PRE_BOOKING_STATUSES = ['Idea', 'Outreach needed', 'Outreach sent', 'Awaiting response', 'In discussion', 'Tentative']
export const INACTIVE_STATUSES = ['On hold', 'Cancelled']

export function statusColor(s: string): string {
  if (s === 'Cancelled') return 'bg-stone-200 text-stone-500 line-through'
  if (s === 'On hold') return 'bg-stone-200 text-stone-700'
  if (s === 'Fully completed') return 'bg-emerald-100 text-emerald-800'
  if (NEEDS_RECAP_STATUSES.includes(s)) return 'bg-orange-100 text-orange-800'
  if (BOOKED_STATUSES.includes(s)) return 'bg-green-100 text-green-800'
  if (s === 'Tentative' || s === 'In discussion') return 'bg-yellow-100 text-yellow-800'
  return 'bg-stone-100 text-stone-700'
}

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Awaiting response',
  'Follow-up needed',
  'In discussion',
  'Booked',
  'Not interested',
  'Lost',
]
export const LEAD_CLOSED = ['Booked', 'Not interested', 'Lost']
export const LEAD_RESPONDED = ['In discussion', 'Booked', 'Not interested']

export const LEAD_SOURCES = [
  'In-store raffle',
  'Customer conversation',
  'QR code / inquiry form',
  'Outreach',
  'Inbound inquiry',
  'Bridal / wedding partner',
  'Sorority outreach',
  'Previous customer',
  'Previous partner',
  'Referral',
  'Community event',
  'Other',
]

export const ORG_TYPES = [
  'Nonprofit',
  'Local business',
  'School',
  'Sorority / Greek life',
  'Bridal / wedding',
  'Community group',
  'Vendor',
  'Corporate',
  'Individual / host',
  'Other',
]

export const RELATIONSHIP_STATUSES = ['Prospect', 'Active partner', 'Past partner', 'Do not pursue']
export const RESPONSE_STATUSES = ['Not contacted', 'Awaiting response', 'Responded', 'Not interested']

export const DONATION_STATUSES = ['New', 'Reviewing', 'Approved', 'Ready', 'Fulfilled', 'Declined']
export const DONATION_OPEN = ['New', 'Reviewing', 'Approved', 'Ready']
export const APPROVAL_STATUSES = ['Not needed', 'Pending', 'Approved', 'Denied']

export const PRIORITIES = ['High', 'Medium', 'Low']
export const INTERACTION_KINDS = ['Email', 'Call', 'Meeting', 'Text', 'In person', 'Social DM', 'Note']
export const CALENDAR_KINDS = ['Meeting', 'Store promotion', 'Deadline', 'Unavailable', 'Office day']
export const DOC_KINDS = ['Canva flyer', 'RSVP page', 'Logo', 'Photo', 'Receipt', 'Corporate memo', 'Link', 'Other']
export const CHECK_STATUSES = ['Not started', 'Requested', 'Sent', 'Received']

/** Optional checklist components that can be turned on/off per event. */
export const CHECKLIST_TAGS: Record<string, string> = {
  flyer: 'Flyer / marketing',
  rsvp: 'RSVP page',
  raffle: 'Raffle',
  vendor: 'Vendors',
  gwp: 'Gift with purchase',
  approval: 'Corporate approvals',
}

export const GOAL_METRICS: { key: string; label: string; money?: boolean }[] = [
  { key: 'color_bar_booked', label: 'Color Bar parties booked' },
  { key: 'color_bar_completed', label: 'Color Bar parties completed' },
  { key: 'events_booked', label: 'Events booked (all types)' },
  { key: 'events_completed', label: 'Events completed' },
  { key: 'event_sales', label: 'Event sales', money: true },
  { key: 'giveback', label: 'Giveback dollars', money: true },
  { key: 'outreach', label: 'Outreach touches' },
]
export const DEFAULT_GOALS: Record<string, number> = { color_bar_booked: 14 }

export const GIVEBACK_TYPES = ['KGB In-Store', 'KGB Off-Site', 'Second Sunday']
export const DEFAULT_GIVEBACK_PCT = 20

/** Days without contact before an existing partner shows up as "reconnect". */
export const RECONNECT_AFTER_DAYS = 90
/** Days a lead can sit in "Awaiting response" before it's flagged. */
export const NUDGE_AFTER_DAYS = 4
