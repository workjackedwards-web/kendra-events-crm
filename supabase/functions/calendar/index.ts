// Subscribable calendar (.ics): events, calendar items and (optionally) open tasks.
// The link is private: anyone with it can read the calendar, so it can be reset in Settings.
import { APP_URL, addDays, admin, localToUtc } from '../_shared/common.ts'

const PRE_BOOKING = ['Idea', 'Outreach needed', 'Outreach sent', 'Awaiting response', 'In discussion', 'Tentative']

function esc(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}
/** Lines longer than 75 bytes must be folded (RFC 5545). */
function fold(line: string) {
  const enc = new TextEncoder()
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ch
    } else cur += ch
  }
  out.push(cur)
  return out.join('\r\n ')
}
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const day = (ymd: string) => ymd.replace(/-/g, '')

function vevent(f: { uid: string; stamp: string; start: string; end: string; summary: string; desc?: string; location?: string; url?: string; status?: string }) {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${f.uid}`,
    `DTSTAMP:${f.stamp}`,
    f.start,
    f.end,
    `SUMMARY:${esc(f.summary)}`,
    f.desc ? `DESCRIPTION:${esc(f.desc)}` : '',
    f.location ? `LOCATION:${esc(f.location)}` : '',
    f.url ? `URL:${f.url}` : '',
    f.status ? `STATUS:${f.status}` : '',
    'END:VEVENT',
  ]
  return lines.filter(Boolean).map(fold).join('\r\n')
}

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get('token') ?? ''
  if (!/^[0-9a-f]{32,64}$/.test(token)) return new Response('Not found', { status: 404 })
  const { data: feed } = await admin.from('calendar_feeds').select('owner_id, include_tasks').eq('token', token).maybeSingle()
  if (!feed) return new Response('Not found', { status: 404 })
  const owner = feed.owner_id as string

  const since = new Date(Date.now() - 180 * 864e5).toISOString()
  const [events, items, tasks] = await Promise.all([
    admin.from('events').select('id, title, status, event_types, start_at, end_at, location_kind, venue_name, venue_address, host_name, updated_at')
      .eq('owner_id', owner).not('start_at', 'is', null).gte('start_at', since).neq('status', 'Cancelled').limit(2000),
    admin.from('calendar_items').select('id, kind, title, start_date, end_date, start_time, notes, created_at')
      .eq('owner_id', owner).gte('start_date', since.slice(0, 10)).limit(2000),
    feed.include_tasks
      ? admin.from('tasks').select('id, title, due_date, priority, event_id, created_at').eq('owner_id', owner).eq('done', false).not('due_date', 'is', null).limit(2000)
      : Promise.resolve({ data: [] as never[], error: null }),
  ])
  const err = events.error ?? items.error ?? tasks.error
  if (err) return new Response('Calendar unavailable', { status: 500 })

  const out: string[] = []
  for (const e of events.data ?? []) {
    const start = new Date(e.start_at)
    const end = e.end_at && new Date(e.end_at) > start ? new Date(e.end_at) : new Date(start.getTime() + 2 * 3600e3)
    const tentative = PRE_BOOKING.includes(e.status) || e.status === 'On hold'
    out.push(vevent({
      uid: `event-${e.id}@events-crm`,
      stamp: utc(new Date(e.updated_at ?? Date.now())),
      start: `DTSTART:${utc(start)}`,
      end: `DTEND:${utc(end)}`,
      summary: (tentative ? '(Tentative) ' : '') + e.title,
      desc: [e.status, (e.event_types ?? []).join(', '), e.host_name ? `Host: ${e.host_name}` : '', `${APP_URL}#/events/${e.id}`].filter(Boolean).join('\n'),
      location: [e.venue_name, e.venue_address].filter(Boolean).join(', ') || (e.location_kind === 'In-store' ? 'In-store' : ''),
      url: `${APP_URL}#/events/${e.id}`,
      status: tentative ? 'TENTATIVE' : 'CONFIRMED',
    }))
  }
  for (const c of items.data ?? []) {
    const timed = Boolean(c.start_time)
    const s = timed ? localToUtc(c.start_date, c.start_time.slice(0, 5)) : null
    out.push(vevent({
      uid: `item-${c.id}@events-crm`,
      stamp: utc(new Date(c.created_at)),
      start: timed ? `DTSTART:${utc(s!)}` : `DTSTART;VALUE=DATE:${day(c.start_date)}`,
      end: timed ? `DTEND:${utc(new Date(s!.getTime() + 3600e3))}` : `DTEND;VALUE=DATE:${day(addDays(c.end_date ?? c.start_date, 1))}`,
      summary: `${c.kind}: ${c.title}`,
      desc: c.notes ?? '',
      url: `${APP_URL}#/calendar`,
    }))
  }
  for (const t of tasks.data ?? []) {
    out.push(vevent({
      uid: `task-${t.id}@events-crm`,
      stamp: utc(new Date(t.created_at)),
      start: `DTSTART;VALUE=DATE:${day(t.due_date)}`,
      end: `DTEND;VALUE=DATE:${day(addDays(t.due_date, 1))}`,
      summary: `☐ ${t.title}`,
      desc: `${t.priority} priority task`,
      url: t.event_id ? `${APP_URL}#/events/${t.event_id}` : `${APP_URL}#/tasks`,
    }))
  }

  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Events & Partnerships//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Events & Partnerships',
    'X-WR-TIMEZONE:America/New_York',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
    ...out,
    'END:VCALENDAR',
    '',
  ].join('\r\n')
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="events.ics"',
      'Cache-Control': 'no-store',
    },
  })
})
