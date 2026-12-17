import {
  DONATION_STATUSES, EVENT_STATUSES, EVENT_TYPES, LEAD_SOURCES, LEAD_STATUSES, ORG_TYPES, PRIORITIES, RELATIONSHIP_STATUSES,
} from './constants'

export type FieldType = 'text' | 'number' | 'int' | 'date' | 'time' | 'list' | 'enum' | 'bool' | 'lookup'

export interface FieldSpec {
  key: string
  label: string
  type: FieldType
  aliases?: string[]
  required?: boolean
  options?: readonly string[]
}

export interface ImportTarget {
  table: 'leads' | 'organizations' | 'events' | 'donations' | 'tasks'
  noun: string
  fields: FieldSpec[]
}

const t = (key: string, label: string, aliases: string[] = [], extra: Partial<FieldSpec> = {}): FieldSpec => ({ key, label, type: 'text', aliases, ...extra })

export const TARGETS: Record<string, ImportTarget> = {
  leads: {
    table: 'leads',
    noun: 'leads',
    fields: [
      t('name', 'Name', ['full name', 'lead', 'client', 'customer', 'host', 'organization', 'org', 'business'], { required: true }),
      t('first_name', 'First name *', ['first', 'first name']),
      t('last_name', 'Last name', ['last', 'surname']),
      t('contact_name', 'Contact person', ['contact']),
      t('email', 'Email', ['e-mail', 'email address']),
      t('phone', 'Phone', ['phone number', 'cell', 'mobile', 'number']),
      t('source', 'Source', ['lead source', 'how found', 'found via'], { type: 'enum', options: LEAD_SOURCES }),
      t('batch', 'Batch / campaign', ['campaign', 'list', 'group']),
      t('event_types', 'Interested in', ['type', 'event type', 'interest'], { type: 'list', options: EVENT_TYPES }),
      t('occasion', 'Occasion'),
      t('birthday', 'Birthday'),
      t('desired_date', 'Desired date', ['date', 'party date', 'preferred date'], { type: 'date' }),
      t('guest_estimate', 'Estimated guests', ['guests', 'guest count', 'party size', 'headcount'], { type: 'int' }),
      t('status', 'Status', ['response', 'stage'], { type: 'enum', options: LEAD_STATUSES }),
      t('initial_contact_date', 'Initial contact', ['first contact', 'date contacted', 'contacted'], { type: 'date' }),
      t('last_contacted', 'Last contacted', ['last contact'], { type: 'date' }),
      t('next_follow_up', 'Next follow-up', ['follow up', 'follow-up date', 'next contact'], { type: 'date' }),
      t('notes', 'Notes', ['comments', 'note']),
    ],
  },
  organizations: {
    table: 'organizations',
    noun: 'partners',
    fields: [
      t('name', 'Organization name', ['organization', 'org', 'business', 'company', 'nonprofit', 'partner', 'name'], { required: true }),
      t('org_type', 'Type', ['organization type', 'category'], { type: 'enum', options: ORG_TYPES }),
      t('contact_name', 'Contact name', ['contact', 'point of contact', 'poc']),
      t('contact_title', 'Contact title', ['title', 'role', 'position']),
      t('email', 'Email', ['e-mail']),
      t('phone', 'Phone', ['phone number', 'cell']),
      t('website', 'Website', ['url', 'site']),
      t('social', 'Social', ['instagram', 'social media', 'ig']),
      t('how_found', 'How I found them', ['source', 'found via', 'lead source'], { type: 'enum', options: LEAD_SOURCES }),
      t('potential_event_types', 'Potential event types', ['event types', 'event ideas', 'type of event'], { type: 'list', options: EVENT_TYPES }),
      t('ein', 'EIN', ['tax id']),
      t('mailing_address', 'Mailing address', ['address']),
      t('check_payable_to', 'Check payable to', ['payable to']),
      t('relationship_status', 'Relationship', ['status', 'relationship status'], { type: 'enum', options: RELATIONSHIP_STATUSES }),
      t('initial_outreach_date', 'Initial outreach', ['first outreach', 'outreach date'], { type: 'date' }),
      t('last_contacted', 'Last contacted', ['last contact'], { type: 'date' }),
      t('next_follow_up', 'Next follow-up', ['follow up', 'follow-up date'], { type: 'date' }),
      t('future_opportunities', 'Future opportunities', ['opportunities']),
      t('notes', 'Notes', ['comments']),
    ],
  },
  events: {
    table: 'events',
    noun: 'events',
    fields: [
      t('title', 'Event name', ['event', 'name', 'title', 'event title'], { required: true }),
      t('event_types', 'Event type(s)', ['type', 'types', 'category'], { type: 'list', options: EVENT_TYPES }),
      t('status', 'Status', [], { type: 'enum', options: EVENT_STATUSES }),
      t('start_date', 'Date', ['event date', 'start date', 'day'], { type: 'date' }),
      t('start_time', 'Start time', ['time', 'starts'], { type: 'time' }),
      t('end_time', 'End time', ['ends'], { type: 'time' }),
      t('partner', 'Partner / organization', ['organization', 'org', 'nonprofit', 'partner', 'business'], { type: 'lookup' }),
      t('host_name', 'Host / contact', ['host', 'contact', 'contact name']),
      t('host_email', 'Host email', ['email']),
      t('host_phone', 'Host phone', ['phone']),
      t('location_kind', 'In-store / off-site', ['location type'], { type: 'enum', options: ['In-store', 'Off-site'] }),
      t('venue_name', 'Venue', ['location', 'venue name']),
      t('venue_address', 'Venue address', ['address']),
      t('occasion', 'Occasion'),
      t('giveback_code', 'Giveback code', ['code']),
      t('giveback_pct', 'Giveback %', ['giveback percent', 'giveback percentage', 'percent'], { type: 'number' }),
      t('sales_goal', 'Sales goal', ['goal'], { type: 'number' }),
      t('expected_attendance', 'Expected attendance', ['expected'], { type: 'int' }),
      t('rsvp_count', 'RSVPs', ['rsvp'], { type: 'int' }),
      t('actual_attendance', 'Actual attendance', ['attendance', 'attended'], { type: 'int' }),
      t('est_guests', 'Estimated guests', ['guests', 'guest count'], { type: 'int' }),
      t('instore_sales', 'In-store sales', ['in store sales', 'store sales', 'instore'], { type: 'number' }),
      t('online_sales', 'Online sales', ['online'], { type: 'number' }),
      t('transactions', 'Transactions', ['trans', 'txns', '# transactions'], { type: 'int' }),
      t('units', 'Units', ['units sold'], { type: 'int' }),
      t('expenses', 'Expenses', ['cost', 'costs'], { type: 'number' }),
      t('assigned_stylist', 'Stylist', ['assigned stylist']),
      t('worth_repeating', 'Worth repeating?', ['do again', 'repeat'], { type: 'enum', options: ['Yes', 'Maybe', 'No'] }),
      t('notes', 'Notes', ['comments']),
    ],
  },
  donations: {
    table: 'donations',
    noun: 'donation requests',
    fields: [
      t('org_name', 'Organization', ['organization name', 'nonprofit', 'org', 'name'], { required: true }),
      t('contact_name', 'Contact name', ['contact']),
      t('email', 'Email'),
      t('phone', 'Phone'),
      t('submittable_no', 'Submittable #', ['submittable', 'request number', 'request #', 'id']),
      t('submitted_date', 'Date submitted', ['submitted', 'date'], { type: 'date' }),
      t('fundraiser_name', 'Fundraiser name', ['fundraiser', 'event']),
      t('fundraiser_date', 'Fundraiser date', ['event date'], { type: 'date' }),
      t('ein', 'EIN'),
      t('status', 'Status', [], { type: 'enum', options: DONATION_STATUSES }),
      t('deadline', 'Donation deadline', ['deadline', 'due', 'due date'], { type: 'date' }),
      t('jewelry', 'Selected jewelry', ['item', 'product', 'jewelry']),
      t('sku', 'SKU'),
      t('retail_value', 'Retail value', ['value', 'price'], { type: 'number' }),
      t('delivery', 'Pickup or shipping', ['delivery', 'pickup'], { type: 'enum', options: ['Pickup', 'Shipping'] }),
      t('fulfilled_date', 'Fulfilled', ['fulfilled date', 'date fulfilled'], { type: 'date' }),
      t('notes', 'Notes'),
    ],
  },
  tasks: {
    table: 'tasks',
    noun: 'tasks',
    fields: [
      t('title', 'Task', ['task name', 'to do', 'todo', 'name', 'item'], { required: true }),
      t('due_date', 'Due date', ['due', 'date', 'deadline'], { type: 'date' }),
      t('priority', 'Priority', [], { type: 'enum', options: PRIORITIES }),
      t('assignee', 'Assigned to', ['owner', 'assigned', 'who']),
      t('event', 'Event', ['event name'], { type: 'lookup' }),
      t('done', 'Done?', ['complete', 'completed', 'status'], { type: 'bool' }),
      t('notes', 'Notes'),
    ],
  },
}

export const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9#%]+/g, '')

/** Guess which field each spreadsheet column belongs to. */
export function autoMap(headers: string[], fields: FieldSpec[]): (string | '')[] {
  const used = new Set<string>()
  const pick = (h: string, exactOnly: boolean) => {
    const n = norm(h)
    if (!n) return ''
    for (const f of fields) {
      if (used.has(f.key)) continue
      const names = [f.key, f.label, ...(f.aliases ?? [])].map(norm)
      if (names.includes(n) || (!exactOnly && names.some((x) => x.length > 3 && (n.includes(x) || x.includes(n))))) return f.key
    }
    return ''
  }
  const out: string[] = headers.map(() => '')
  for (const exact of [true, false])
    headers.forEach((h, i) => {
      if (out[i]) return
      const k = pick(h, exact)
      if (k) {
        out[i] = k
        used.add(k)
      }
    })
  return out
}

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

export function parseDate(v: unknown): string | null {
  if (v == null || v === '') return null
  if (v instanceof Date) return isNaN(v.getTime()) ? null : ymd(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate())
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000) // Excel serial date
      return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
    }
    return null
  }
  const s = String(v).trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return ymd(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/)
  if (m) {
    let y = m[3] ? +m[3] : new Date().getFullYear()
    if (y < 100) y += 2000
    return ymd(y, +m[1], +m[2])
  }
  m = s.toLowerCase().match(/([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?/)
  if (m && MONTHS.includes(m[1])) return ymd(m[3] ? +m[3] : new Date().getFullYear(), MONTHS.indexOf(m[1]) + 1, +m[2])
  const d = new Date(s)
  return isNaN(d.getTime()) ? null : ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

/** "6pm", "6:30 PM", "18:00", Excel time fraction or Date → "HH:MM" */
export function parseTime(v: unknown): string | null {
  if (v == null || v === '') return null
  if (v instanceof Date) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const mins = Math.round(v * 1440)
    return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`
  }
  const m = String(v).trim().toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?/)
  if (!m) return null
  let h = +m[1]
  const min = m[2] ? +m[2] : 0
  if (m[3]?.startsWith('p') && h < 12) h += 12
  if (m[3]?.startsWith('a') && h === 12) h = 0
  return h < 24 && min < 60 ? `${pad(h)}:${pad(min)}` : null
}

export function parseNumber(v: unknown): number | null {
  if (v == null || v === '') return null
  if (typeof v === 'number') return v
  const n = Number(String(v).replace(/[$,%\s]/g, '').replace(/^\((.*)\)$/, '-$1'))
  return isNaN(n) ? null : n
}

const TYPE_HINTS: [RegExp, string][] = [
  [/color\s*bar|cb\b/, 'Color Bar Party'],
  [/second\s*sun|2nd\s*sun/, 'Second Sunday'],
  [/(kgb|give\s*back|giveback).*(off|outside)|off.?site.*(kgb|give)/, 'KGB Off-Site'],
  [/kgb|give\s*back|giveback/, 'KGB In-Store'],
  [/pop.?up|off.?site|market|activation/, 'Off-Site Pop-Up'],
  [/private|vip|shopping/, 'Private Shopping'],
  [/community|partner|mahjong|wellness|floral|experiential/, 'Community Partnership'],
  [/corporate|company|golden|friends/, 'Corporate'],
]

function matchOption(raw: string, options: readonly string[]): string | null {
  const n = norm(raw)
  if (!n) return null
  const exact = options.find((o) => norm(o) === n)
  if (exact) return exact
  if (options === EVENT_TYPES) {
    const low = raw.toLowerCase()
    for (const [re, v] of TYPE_HINTS) if (re.test(low)) return v
  }
  return options.find((o) => norm(o).includes(n) || n.includes(norm(o))) ?? null
}

export function parseValue(f: FieldSpec, v: unknown): unknown {
  switch (f.type) {
    case 'date':
      return parseDate(v)
    case 'time':
      return parseTime(v)
    case 'number':
      return parseNumber(v)
    case 'int': {
      const n = parseNumber(v)
      return n == null ? null : Math.round(n)
    }
    case 'bool':
      return v === true || /^(y|yes|true|x|done|complete|completed|1)$/i.test(String(v ?? '').trim())
    case 'list': {
      if (v == null || v === '') return []
      const parts = String(v).split(/[,;/&\n]|\band\b/).map((p) => p.trim()).filter(Boolean)
      const out = new Set<string>()
      for (const p of parts) {
        const m = matchOption(p, f.options!)
        if (m) out.add(m)
      }
      if (!out.size) {
        const m = matchOption(String(v), f.options!)
        if (m) out.add(m)
      }
      return [...out]
    }
    case 'enum':
      return v == null || v === '' ? null : matchOption(String(v), f.options!)
    default: {
      if (v == null) return null
      if (v instanceof Date) return parseDate(v)
      const s = String(v).trim()
      return s || null
    }
  }
}

/** Minimal CSV parser (quotes, commas, newlines in quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',' || c === '\t') {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/** Plain-language format for the in-app guide. */
export function formatHint(f: FieldSpec): string {
  const extra: Record<string, string> = {
    first_name: 'Required unless you have one "Name" column instead (person or organization).',
    last_name: 'Combined with First name.',
    start_time: 'Like 6pm, 6:30 PM or 18:00. Leave blank for noon.',
    end_time: 'Like 8pm or 20:00.',
    partner: 'Organization name exactly as it appears in Partners (import Partners first). Unmatched names go into Notes.',
    event: 'Event name exactly as it appears in Events. Leave blank for a standalone task.',
    giveback_pct: 'Number like 20 or 20%. Leave blank for 20% on giveback events.',
    start_date: 'Event day. Past dates are saved as history; future dates also get a checklist.',
  }
  if (extra[f.key]) return extra[f.key]
  switch (f.type) {
    case 'date':
      return 'A date: 3/14/2027, 2027-03-14 or Mar 14 2027.'
    case 'number':
      return 'A number. $ , and % are fine.'
    case 'int':
      return 'A whole number.'
    case 'bool':
      return 'Yes / Done / X for done; anything else means not done.'
    case 'list':
      return `One or more, separated by commas: ${f.options!.join(', ')}. Close spellings work (e.g. "KGB", "pop-up").`
    case 'enum':
      return `One of: ${f.options!.join(', ')}.`
    default:
      return 'Any text.'
  }
}
