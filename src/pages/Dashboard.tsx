import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { TaskListView } from '../components/TaskList'
import { Badge, Button, Card, Empty, Loading, Progress, Stat } from '../components/ui'
import { goalFor, useLoad } from '../lib/data'
import { insights, loadEverything, monthActuals } from '../lib/insights'
import { GOAL_METRICS, TYPE_COLORS, statusColor } from '../lib/constants'
import { fmtDate, fmtShort, fmtTime, monthKey, relLabel } from '../lib/dates'
import { money } from '../lib/calc'

export default function Dashboard() {
  const { data, reload, error } = useLoad(loadEverything)
  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!data) return <Loading />
  const i = insights(data)
  const month = monthKey(new Date())
  const actual = monthActuals(data, month)
  const goalRows = GOAL_METRICS.map((g) => ({ ...g, target: goalFor(data.goals, g.key, month), value: actual[g.key] })).filter((g) => g.target != null)
  const evById = data.events
  const followUps = i.followUpLeads.length + i.followUpOrgs.length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">{format(new Date(), 'EEEE, MMMM d')}</p>
          <h1 className="font-serif text-2xl">Here's your day</h1>
        </div>
        <div className="flex gap-2">
          <Link to="/leads">
            <Button>+ Lead</Button>
          </Link>
          <Link to="/events/new">
            <Button variant="primary">+ Event</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Overdue tasks" value={<span className={i.overdue.length ? 'text-red-600' : ''}>{i.overdue.length}</span>} to="/tasks" />
        <Stat label="Due today" value={i.todayTasks.length} to="/tasks" />
        <Stat label="Follow-ups due" value={followUps} sub={`${i.followUpLeads.length} leads · ${i.followUpOrgs.length} partners`} to="/leads?status=followup" />
        <Stat label="Donation requests" value={i.pendingDonations.length} sub="open" to="/donations" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-5 lg:col-span-2">
          {(i.overdue.length > 0 || i.todayTasks.length > 0) && (
            <Card title="Today & overdue" action={<Link className="text-xs text-amber-800" to="/tasks">All tasks →</Link>}>
              <TaskListView tasks={[...i.overdue, ...i.todayTasks]} events={evById} onChanged={reload} />
            </Card>
          )}
          <Card title="Upcoming events" action={<Link className="text-xs text-amber-800" to="/events">All →</Link>}>
            {i.upcoming.length === 0 ? (
              <Empty>No upcoming events. Time to book some!</Empty>
            ) : (
              <ul className="divide-y divide-stone-100">
                {i.upcoming.slice(0, 7).map((e) => (
                  <li key={e.id}>
                    <Link to={`/events/${e.id}`} className="flex items-center gap-3 py-2 hover:bg-stone-50">
                      <div className="w-14 shrink-0 text-xs text-stone-500">
                        <div className="font-semibold text-stone-800">{fmtShort(e.start_at)}</div>
                        {fmtTime(e.start_at)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{e.title}</div>
                        <div className="flex flex-wrap gap-1">
                          {e.event_types.map((t) => (
                            <Badge key={t} className={TYPE_COLORS[t]}>
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <Badge className={statusColor(e.status)}>{e.status}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Coming up this week">
            <TaskListView tasks={i.deadlines} events={evById} onChanged={reload} empty="No deadlines in the next 7 days." />
          </Card>
          {followUps > 0 && (
            <Card title="Follow-ups" action={<Link className="text-xs text-amber-800" to="/leads?status=followup">Leads →</Link>}>
              <ul className="divide-y divide-stone-100 text-sm">
                {i.followUpLeads.slice(0, 8).map((l) => (
                  <li key={l.id} className="flex justify-between gap-2 py-1.5">
                    <Link to="/leads" className="truncate hover:underline">
                      {l.name}
                    </Link>
                    <span className="shrink-0 text-xs text-stone-500">
                      {l.status}
                      {l.last_contacted && ` · last ${relLabel(l.last_contacted)}`}
                    </span>
                  </li>
                ))}
                {i.followUpOrgs.slice(0, 6).map((o) => (
                  <li key={o.id} className="flex justify-between gap-2 py-1.5">
                    <Link to={`/partners/${o.id}`} className="truncate hover:underline">
                      {o.name}
                    </Link>
                    <span className="shrink-0 text-xs text-stone-500">{o.last_contacted ? `last ${relLabel(o.last_contacted)}` : 'reconnect'}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card title={`${format(new Date(), 'MMMM')} goals`} action={<Link className="text-xs text-amber-800" to="/settings">Edit</Link>}>
            <div className="space-y-3">
              {goalRows.map((g) => (
                <div key={g.key}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{g.label}</span>
                    <span className="font-medium">
                      {g.money ? money(g.value) : g.value} / {g.money ? money(g.target) : g.target}
                    </span>
                  </div>
                  <Progress value={g.value} target={g.target} />
                </div>
              ))}
              <div className="flex justify-between border-t border-stone-100 pt-2 text-sm">
                <span className="text-stone-500">Event sales this month</span>
                <span className="font-medium">{money(actual.event_sales)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-stone-500">Giveback this month</span>
                <span className="font-medium">{money(actual.giveback)}</span>
              </div>
            </div>
          </Card>
          <Card title="Booked, next 3 months">
            <div className="grid grid-cols-3 gap-2 text-center">
              {i.next3.map((m) => (
                <Link key={m.month} to={`/events?month=${m.month.slice(0, 7)}&when=all`} className="rounded-lg bg-stone-50 p-2 hover:bg-stone-100">
                  <div className="text-xs text-stone-500">{m.label}</div>
                  <div className="text-2xl font-semibold">{m.booked}</div>
                  <div className="text-[11px] text-stone-500">
                    +{m.tentative} tentative · {m.colorBar} CB
                  </div>
                </Link>
              ))}
            </div>
          </Card>
          {i.toFinalize.length > 0 && (
            <Card title="Needs to be finalized">
              <EventMiniList events={i.toFinalize} />
            </Card>
          )}
          {i.needsRecap.length > 0 && (
            <Card title="Completed, needs recap">
              <EventMiniList events={i.needsRecap} />
            </Card>
          )}
          {i.needsPartner.length > 0 && (
            <Card title="Recurring dates without a partner">
              <EventMiniList events={i.needsPartner.slice(0, 6)} />
            </Card>
          )}
          {i.pendingDonations.length > 0 && (
            <Card title="Pending donation requests" action={<Link className="text-xs text-amber-800" to="/donations">All →</Link>}>
              <ul className="space-y-1 text-sm">
                {i.pendingDonations.slice(0, 5).map((d) => (
                  <li key={d.id} className="flex justify-between gap-2">
                    <span className="truncate">{d.org_name}</span>
                    <span className="shrink-0 text-xs text-stone-500">
                      {d.status}
                      {d.deadline && ` · due ${fmtShort(d.deadline)}`}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function EventMiniList({ events }: { events: { id: string; title: string; start_at: string | null; status: string }[] }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {events.map((e) => (
        <li key={e.id} className="flex items-center justify-between gap-2">
          <Link to={`/events/${e.id}`} className="truncate hover:underline">
            {e.title}
          </Link>
          <span className="shrink-0 text-xs text-stone-500">
            {fmtDate(e.start_at, 'MMM d')} · {e.status}
          </span>
        </li>
      ))}
    </ul>
  )
}
