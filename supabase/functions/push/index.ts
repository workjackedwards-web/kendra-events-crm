// Phone/laptop notifications.
//   GET                          → the public key browsers need to subscribe
//   POST {action:"test"}         → sends a test to the signed-in person's devices (needs her login)
//   POST {action:"daily"}        → morning summary for everyone (called by the daily job with its secret)
import webpush from 'npm:web-push@3.6.7'
import { APP_URL, addDays, admin, cors, json, localParts, localToUtc } from '../_shared/common.ts'

const SEND_HOUR = 8 // 8 AM Charleston time
const NUDGE_AFTER_DAYS = 4
const LEAD_CLOSED = ['Booked', 'Not interested', 'Lost']

async function secret(name: string) {
  const { data } = await admin.from('app_secrets').select('value').eq('name', name).maybeSingle()
  return (data?.value as string | undefined) ?? null
}

/** VAPID keys are created on first use and kept in the database, so there is nothing to configure. */
async function vapid() {
  let pub = await secret('vapid_public')
  let priv = await secret('vapid_private')
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys()
    await admin.from('app_secrets').upsert(
      [{ name: 'vapid_public', value: k.publicKey }, { name: 'vapid_private', value: k.privateKey }],
      { onConflict: 'name', ignoreDuplicates: true },
    )
    pub = await secret('vapid_public')
    priv = await secret('vapid_private')
  }
  webpush.setVapidDetails('https://workjackedwards-web.github.io/kendra-events-crm/', pub!, priv!)
  return pub!
}

type Sub = { id: string; owner_id: string; endpoint: string; p256dh: string; auth: string; last_sent_on: string | null }

async function sendTo(subs: Sub[], payload: { title: string; body: string; url: string; tag: string }) {
  let sent = 0
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 12 * 3600, urgency: 'normal' })
      sent++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      // The device unsubscribed or the browser data was cleared: forget it.
      if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id)
      else console.error('push failed', code, (e as Error).message)
    }
  }
  return sent
}

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** What she should hear about this morning. Null when there's nothing worth a buzz. */
async function digest(owner: string, today: string) {
  const dayStart = localToUtc(today).toISOString()
  const dayEnd = localToUtc(addDays(today, 1)).toISOString()
  const [tasks, leads, orgs, events, donations] = await Promise.all([
    admin.from('tasks').select('due_date').eq('owner_id', owner).eq('done', false).lte('due_date', today),
    admin.from('leads').select('status, next_follow_up, last_contacted').eq('owner_id', owner).not('status', 'in', `(${LEAD_CLOSED.map((s) => `"${s}"`).join(',')})`),
    admin.from('organizations').select('id').eq('owner_id', owner).neq('relationship_status', 'Do not pursue').lte('next_follow_up', today),
    admin.from('events').select('title, start_at').eq('owner_id', owner).neq('status', 'Cancelled').gte('start_at', dayStart).lt('start_at', dayEnd).order('start_at'),
    admin.from('donations').select('id').eq('owner_id', owner).in('status', ['New', 'Reviewing', 'Approved', 'Ready']).lte('deadline', addDays(today, 3)),
  ])
  const overdue = (tasks.data ?? []).filter((t) => t.due_date < today).length
  const dueToday = (tasks.data ?? []).filter((t) => t.due_date === today).length
  const nudgeBefore = addDays(today, -NUDGE_AFTER_DAYS)
  const followUps = (leads.data ?? []).filter((l) =>
    l.status === 'Follow-up needed' || l.status === 'New' ||
    (l.next_follow_up && l.next_follow_up <= today) ||
    (!l.next_follow_up && ['Contacted', 'Awaiting response'].includes(l.status) && l.last_contacted && l.last_contacted <= nudgeBefore),
  ).length + (orgs.data?.length ?? 0)
  const donationsDue = donations.data?.length ?? 0
  const todays = events.data ?? []
  const monthEnd = addDays(today, 1).slice(8, 10) === '01'

  const parts: string[] = []
  if (todays.length) parts.push(`Today: ${todays.map((e) => e.title).join(', ')}`)
  if (overdue) parts.push(`${plural(overdue, 'overdue task')}`)
  if (dueToday) parts.push(`${plural(dueToday, 'task')} due today`)
  if (followUps) parts.push(`${plural(followUps, 'follow-up')} to send`)
  if (donationsDue) parts.push(`${plural(donationsDue, 'donation request')} due within 3 days`)
  if (monthEnd) parts.push('Last day of the month: download your backup')
  if (!parts.length) return null

  const title = todays.length ? `Event day: ${plural(todays.length, 'event')} today` : "Today's to-do"
  const url = overdue || dueToday ? `${APP_URL}#/tasks` : followUps ? `${APP_URL}#/leads` : APP_URL
  return { title, body: parts.join(' · '), url, tag: `daily-${today}` }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    if (req.method === 'GET') return json({ publicKey: await vapid() })
    const body = await req.json().catch(() => ({}))

    if (body.action === 'test') {
      const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
      const { data: u } = await admin.auth.getUser(jwt)
      if (!u?.user) return json({ error: 'Sign in first' }, 401)
      await vapid()
      const { data: subs } = await admin.from('push_subscriptions').select('*').eq('owner_id', u.user.id)
      const today = localParts().ymd
      const d = (await digest(u.user.id, today)) ?? { title: 'Notifications are on', body: 'Nothing due today. You will get a summary at 8 AM on days something needs you.', url: APP_URL, tag: 'test' }
      const sent = await sendTo((subs ?? []) as Sub[], { ...d, tag: 'test' })
      return json({ sent, devices: subs?.length ?? 0 })
    }

    if (body.action === 'daily') {
      const expected = await secret('cron_secret')
      if (!expected || req.headers.get('x-cron-secret') !== expected) return json({ error: 'Forbidden' }, 403)
      const now = localParts()
      if (now.hour !== SEND_HOUR && !body.force) return json({ skipped: `It's ${now.hour}:00 in Charleston` })
      await vapid()
      const { data: subs } = await admin.from('push_subscriptions').select('*')
      const byOwner = new Map<string, Sub[]>()
      for (const s of (subs ?? []) as Sub[]) {
        if (s.last_sent_on === now.ymd && !body.force) continue
        byOwner.set(s.owner_id, [...(byOwner.get(s.owner_id) ?? []), s])
      }
      let sent = 0
      for (const [owner, list] of byOwner) {
        const d = await digest(owner, now.ymd)
        if (d) sent += await sendTo(list, d)
        await admin.from('push_subscriptions').update({ last_sent_on: now.ymd }).in('id', list.map((s) => s.id))
      }
      return json({ people: byOwner.size, sent })
    }
    return json({ error: 'Unknown action' }, 400)
  } catch (e) {
    console.error(e)
    return json({ error: (e as Error).message }, 500)
  }
})
