import { useEffect, useState } from 'react'
import { Button, Card, ErrorNote, Loading } from './ui'
import { must, supabase } from '../lib/supabase'
import { currentSubscription, disablePush, enablePush, fnUrl, isIOS, isInstalled, pushSupported, sendTestPush } from '../lib/notify'

type Feed = { owner_id: string; token: string; include_tasks: boolean }
const setupHint = 'If it says the service is not set up, the one-time server setup (README, "Calendar feed and notifications") has not been done yet.'

export default function AlertsSettings() {
  return (
    <div className="space-y-4">
      <Notifications />
      <CalendarFeed />
    </div>
  )
}

function Notifications() {
  const [on, setOn] = useState<boolean | null>(null)
  const [devices, setDevices] = useState<{ id: string; device: string | null; created_at: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function refresh() {
    setOn(Boolean(await currentSubscription()))
    const { data } = await supabase.from('push_subscriptions').select('id, device, created_at').order('created_at')
    setDevices(data ?? [])
  }
  useEffect(() => {
    refresh()
  }, [])

  async function run(f: () => Promise<string | void>) {
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const m = await f()
      if (m) setMsg(m)
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
    refresh()
  }

  const needsInstall = isIOS() && !isInstalled()
  return (
    <Card title="Phone notifications">
      <p className="mb-3 text-sm text-stone-600">
        A summary at 8 AM on days something needs you: events today, overdue and due tasks, follow-ups to send, donation deadlines, and the month-end backup. Nothing is sent on quiet days.
      </p>
      <ErrorNote error={error} />
      {msg && <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</div>}
      {needsInstall ? (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          On iPhone, notifications only work from the Home Screen app. In Safari tap <b>Share</b> → <b>Add to Home Screen</b>, open the app from your Home Screen, sign in, and come back to this page.
        </div>
      ) : !pushSupported() ? (
        <p className="text-sm text-amber-800">This browser can't receive notifications. Try Chrome, Edge or Safari.</p>
      ) : on === null ? (
        <Loading />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {on ? (
            <>
              <span className="text-sm font-medium text-emerald-700">✓ On for this device</span>
              <Button disabled={busy} onClick={() => run(async () => {
                const r = await sendTestPush()
                return r.sent ? `Sent to ${r.devices === 1 ? 'your device' : `${r.sent} of ${r.devices} devices`}. It can take a few seconds.` : 'No device received it. Turn notifications off and on again.'
              })}>Send a test</Button>
              <Button variant="ghost" disabled={busy} onClick={() => run(async () => { await disablePush(); return 'Turned off for this device.' })}>Turn off here</Button>
            </>
          ) : (
            <Button variant="primary" disabled={busy} onClick={() => run(async () => { await enablePush(); return 'Notifications are on for this device. Tap "Send a test" to check.' })}>
              Turn on notifications for this device
            </Button>
          )}
        </div>
      )}
      {devices.length > 0 && (
        <div className="mt-4 text-xs text-stone-500">
          Getting notifications: {devices.map((d) => d.device || 'Device').join(', ')}
        </div>
      )}
      <p className="mt-2 text-xs text-stone-400">Turn it on separately on each phone or laptop you want buzzed. {setupHint}</p>
    </Card>
  )
}

function CalendarFeed() {
  const [feed, setFeed] = useState<Feed | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function load() {
    const { data, error } = await supabase.from('calendar_feeds').select('*').maybeSingle()
    if (error) setError(error.message.includes('calendar_feeds') ? `The calendar feed isn't set up in the database yet. ${setupHint}` : error.message)
    setFeed((data as Feed) ?? null)
  }
  useEffect(() => {
    load()
  }, [])

  async function create() {
    try {
      must(await supabase.from('calendar_feeds').insert({}))
      load()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function setTasks(v: boolean) {
    must(await supabase.from('calendar_feeds').update({ include_tasks: v }).eq('owner_id', feed!.owner_id))
    load()
  }
  async function reset() {
    if (!confirm('Make a new link? Calendars subscribed with the old link will stop updating, and you will need to subscribe again.')) return
    must(await supabase.from('calendar_feeds').delete().eq('owner_id', feed!.owner_id))
    await create()
  }

  if (feed === undefined) return <Loading />
  const url = feed ? `${fnUrl('calendar')}?token=${feed.token}` : ''
  const webcal = url.replace(/^https?:/, 'webcal:')
  return (
    <Card title="Calendar feed (Outlook, iPhone, Google)">
      <p className="mb-3 text-sm text-stone-600">
        Subscribe once and your events and calendar items show up in your normal calendar, updating on their own. It's one-way: change things here, not in Outlook.
      </p>
      <ErrorNote error={error} />
      {!feed ? (
        <Button variant="primary" onClick={create}>Create my calendar link</Button>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input readOnly value={url} className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 font-mono text-xs" onFocus={(e) => e.target.select()} />
            <Button onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied ✓' : 'Copy'}</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={webcal} className="inline-flex items-center rounded-lg bg-stone-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-stone-700">Add to iPhone / Mac Calendar</a>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={feed.include_tasks} onChange={(e) => setTasks(e.target.checked)} />
            Also show open tasks on their due dates (can get busy)
          </label>
          <details className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-700">
            <summary className="cursor-pointer font-medium">How to subscribe</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><b>iPhone:</b> tap "Add to iPhone / Mac Calendar" above, then Subscribe. Or Settings → Calendar → Accounts → Add Account → Other → Add Subscribed Calendar, and paste the link.</li>
              <li><b>Outlook (web or new Outlook):</b> Calendar → Add calendar → Subscribe from web → paste the link → Import.</li>
              <li><b>Google Calendar:</b> Other calendars → + → From URL → paste the link.</li>
              <li>Outlook and Google check for changes every few hours, so a new event can take a while to appear. iPhone can be set to check every 15 minutes.</li>
              <li>If your work Outlook refuses outside calendars, that's a company setting; use your phone's calendar instead.</li>
            </ul>
          </details>
          <p className="text-xs text-stone-500">
            Anyone with this link can see your event calendar, so don't share it.{' '}
            <button className="underline" onClick={reset}>Make a new link</button> if it gets out.
          </p>
        </div>
      )}
    </Card>
  )
}
