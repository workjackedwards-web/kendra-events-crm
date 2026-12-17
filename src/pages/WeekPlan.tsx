import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addWeeks, eachDayOfInterval, endOfWeek, format, startOfWeek } from 'date-fns'
import { TaskListView } from '../components/TaskList'
import { Badge, Button, Card, Loading, PageHeader, cx } from '../components/ui'
import { useLoad } from '../lib/data'
import { insights, loadEverything } from '../lib/insights'
import { PRIORITIES, statusColor } from '../lib/constants'
import { fmtShort, fmtTime, localDay, today, ymd } from '../lib/dates'

/** Weekly planning view: what to prioritize on office days. */
export default function WeekPlan() {
  const [cursor, setCursor] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }))
  const { data, reload } = useLoad(loadEverything)
  if (!data) return <Loading />
  const i = insights(data)
  const days = eachDayOfInterval({ start: cursor, end: endOfWeek(cursor, { weekStartsOn: 1 }) })
  const weekEnd = ymd(days[6])
  const t = today()
  const open = data.tasks.filter((k) => !k.done)
  const pr = (p: string) => PRIORITIES.indexOf(p)

  // Ranked priorities for the week
  const priorities: { label: string; detail: string; to: string; tone: string }[] = [
    ...i.overdue.map((k) => ({ label: k.title, detail: `overdue since ${fmtShort(k.due_date)}`, to: k.event_id ? `/events/${k.event_id}` : '/tasks', tone: 'text-red-700' })),
    ...open
      .filter((k) => k.priority === 'High' && k.due_date && k.due_date >= t && k.due_date <= weekEnd)
      .map((k) => ({ label: k.title, detail: `high priority · due ${fmtShort(k.due_date)}`, to: k.event_id ? `/events/${k.event_id}` : '/tasks', tone: 'text-amber-800' })),
    ...i.toFinalize.map((e) => ({ label: `Finalize: ${e.title}`, detail: `${e.status} · event ${fmtShort(e.start_at)}`, to: `/events/${e.id}`, tone: 'text-amber-800' })),
    ...i.followUpLeads.map((l) => ({ label: `Follow up: ${l.name}`, detail: l.status, to: '/leads?status=followup', tone: 'text-stone-700' })),
    ...i.followUpOrgs.map((o) => ({ label: `Reach out: ${o.name}`, detail: 'partner follow-up', to: `/partners/${o.id}`, tone: 'text-stone-700' })),
    ...i.donationsDueSoon.map((d) => ({ label: `Donation: ${d.org_name}`, detail: `due ${fmtShort(d.deadline)}`, to: '/donations', tone: 'text-stone-700' })),
    ...i.needsRecap.map((e) => ({ label: `Recap: ${e.title}`, detail: e.status, to: `/events/${e.id}`, tone: 'text-stone-700' })),
    ...i.needsPartner.slice(0, 3).map((e) => ({ label: `Find partner: ${e.title}`, detail: fmtShort(e.start_at), to: `/events/${e.id}`, tone: 'text-orange-700' })),
  ]
  const officeDays = new Set(data.items.filter((x) => x.kind === 'Office day').map((x) => x.start_date))

  return (
    <div>
      <PageHeader
        title="Week plan"
        sub={`${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d')}`}
        actions={
          <div className="flex gap-1">
            <Button size="sm" onClick={() => setCursor(addWeeks(cursor, -1))}>
              ‹
            </Button>
            <Button size="sm" onClick={() => setCursor(startOfWeek(new Date(), { weekStartsOn: 1 }))}>
              This week
            </Button>
            <Button size="sm" onClick={() => setCursor(addWeeks(cursor, 1))}>
              ›
            </Button>
          </div>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          {days.map((d) => {
            const k = ymd(d)
            const evs = data.events.filter((e) => localDay(e.start_at) === k && e.status !== 'Cancelled')
            const items = data.items.filter((x) => x.start_date <= k && (x.end_date ?? x.start_date) >= k && x.kind !== 'Office day')
            const due = open.filter((x) => x.due_date === k).sort((a, b) => pr(a.priority) - pr(b.priority))
            return (
              <Card
                key={k}
                className={cx(k === t && 'ring-2 ring-amber-400')}
                title={
                  <span>
                    {format(d, 'EEEE, MMM d')} {officeDays.has(k) && <Badge className="ml-1 bg-indigo-100 text-indigo-800">office day</Badge>}
                  </span>
                }
              >
                {evs.length + items.length + due.length === 0 ? (
                  <p className="text-sm text-stone-400">Open day.</p>
                ) : (
                  <div className="space-y-2">
                    {evs.map((e) => (
                      <Link key={e.id} to={`/events/${e.id}`} className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-sm">
                        <span>
                          <b>{fmtTime(e.start_at)}</b> {e.title}
                        </span>
                        <Badge className={statusColor(e.status)}>{e.status}</Badge>
                      </Link>
                    ))}
                    {items.map((x) => (
                      <div key={x.id} className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-sm">
                        {x.start_time && <b>{x.start_time.slice(0, 5)} </b>}
                        {x.kind}: {x.title}
                      </div>
                    ))}
                    {due.length > 0 && <TaskListView tasks={due} events={data.events} onChanged={reload} />}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
        <Card title="Priorities for your office days" className="lg:sticky lg:top-6 lg:self-start">
          {priorities.length === 0 ? (
            <p className="text-sm text-stone-400">You're caught up.</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {priorities.slice(0, 20).map((p, n) => (
                <li key={n} className="flex gap-2">
                  <span className="w-5 shrink-0 text-right text-stone-400">{n + 1}.</span>
                  <Link to={p.to} className="min-w-0 hover:underline">
                    <div className={cx('font-medium', p.tone)}>{p.label}</div>
                    <div className="text-xs text-stone-500">{p.detail}</div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-3 text-xs text-stone-400">Mark office days on the Calendar (+ Meeting / date → Office day).</p>
        </Card>
      </div>
    </div>
  )
}
