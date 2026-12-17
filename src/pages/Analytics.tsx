import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { addMonths, addQuarters, addYears, endOfMonth, endOfQuarter, endOfYear, format, startOfMonth, startOfQuarter, startOfYear } from 'date-fns'
import { Button, Card, Loading, PageHeader, Select, Stat } from '../components/ui'
import { useLoad } from '../lib/data'
import { loadEverything, isColorBar } from '../lib/insights'
import { BOOKED_STATUSES, COMPLETED_STATUSES, EVENT_TYPES, INACTIVE_STATUSES, LEAD_RESPONDED } from '../lib/constants'
import { localDay, ymd } from '../lib/dates'
import { hasGiveback, metrics, money, num, pct } from '../lib/calc'
import { downloadCsv } from '../lib/csv'
import type { EventRec } from '../lib/types'

type Period = 'month' | 'quarter' | 'year'

function range(p: Period, anchor: Date): [Date, Date, string] {
  if (p === 'month') return [startOfMonth(anchor), endOfMonth(anchor), format(anchor, 'MMMM yyyy')]
  if (p === 'quarter') return [startOfQuarter(anchor), endOfQuarter(anchor), `Q${format(anchor, 'Q yyyy')}`]
  return [startOfYear(anchor), endOfYear(anchor), format(anchor, 'yyyy')]
}

function agg(events: EventRec[]) {
  let sales = 0, instore = 0, online = 0, goal = 0, goalSales = 0, giveback = 0, tx = 0, units = 0, rsvp = 0, att = 0, attWithRsvp = 0, cost = 0, txSales = 0
  for (const e of events) {
    const m = metrics(e)
    sales += m.totalSales ?? 0
    instore += e.instore_sales ?? 0
    online += e.online_sales ?? 0
    if (e.sales_goal && m.totalSales != null) {
      goal += e.sales_goal
      goalSales += m.totalSales
    }
    giveback += m.giveback ?? 0
    if (e.transactions) {
      tx += e.transactions
      units += e.units ?? 0
      txSales += m.totalSales ?? 0
    }
    if (e.rsvp_count && e.actual_attendance != null) {
      rsvp += e.rsvp_count
      attWithRsvp += e.actual_attendance
    }
    att += e.actual_attendance ?? 0
    cost += m.totalCost
  }
  return { sales, instore, online, goal, goalAtt: goal ? goalSales / goal : null, giveback, tx, spt: tx ? txSales / tx : null, upt: tx ? units / tx : null, rsvp, att, attRate: rsvp ? attWithRsvp / rsvp : null, cost }
}

export default function Analytics() {
  const { data } = useLoad(loadEverything)
  const [period, setPeriod] = useState<Period>('month')
  const [anchor, setAnchor] = useState(new Date())
  const [sort, setSort] = useState<'sales' | 'giveback' | 'spt' | 'goal' | 'date'>('date')
  const [from, to, label] = range(period, anchor)
  const f = ymd(from)
  const t = ymd(to)
  const step = (n: number) => setAnchor(period === 'month' ? addMonths(anchor, n) : period === 'quarter' ? addQuarters(anchor, n) : addYears(anchor, n))

  const r = useMemo(() => {
    if (!data) return null
    const inR = (d: string | null | undefined) => !!d && d >= f && d <= t
    const live = data.events.filter((e) => !INACTIVE_STATUSES.includes(e.status))
    const held = live.filter((e) => inR(localDay(e.start_at)))
    const completed = held.filter((e) => COMPLETED_STATUSES.includes(e.status))
    const booked = live.filter((e) => BOOKED_STATUSES.includes(e.status) && inR(e.booked_on))
    const a = agg(completed)

    // partners: new = first ever event with them falls in range
    const firstEvent = new Map<string, string>()
    for (const e of live) {
      const d = localDay(e.start_at)
      if (e.organization_id && d && (!firstEvent.has(e.organization_id) || d < firstEvent.get(e.organization_id)!)) firstEvent.set(e.organization_id, d)
    }
    const partnersInRange = new Set(held.map((e) => e.organization_id).filter(Boolean) as string[])
    const newPartners = [...partnersInRange].filter((id) => inR(firstEvent.get(id)))
    const nonprofits = new Set([
      ...completed.filter((e) => hasGiveback(e) && e.organization_id).map((e) => e.organization_id!),
      ...data.donations.filter((d) => d.status === 'Fulfilled' && inR(d.fulfilled_date)).map((d) => d.organization_id ?? d.org_name),
    ])
    const donations = data.donations.filter((d) => d.status === 'Fulfilled' && inR(d.fulfilled_date))

    const leads = data.leads.filter((l) => inR(l.initial_contact_date ?? l.created_at.slice(0, 10)))
    const contacted = leads.filter((l) => l.status !== 'New')
    const responded = leads.filter((l) => LEAD_RESPONDED.includes(l.status))
    const leadBooked = leads.filter((l) => l.status === 'Booked')

    const byType = EVENT_TYPES.map((type) => {
      const evs = completed.filter((e) => e.event_types.includes(type))
      return { type, count: held.filter((e) => e.event_types.includes(type)).length, completed: evs.length, ...agg(evs) }
    }).filter((x) => x.count)

    const orgName = new Map(data.orgs.map((o) => [o.id, o.name]))
    const byPartner = [...partnersInRange]
      .map((id) => {
        const evs = completed.filter((e) => e.organization_id === id)
        return { id, name: orgName.get(id) ?? '?', count: evs.length, ...agg(evs), repeat: !newPartners.includes(id) }
      })
      .sort((x, y) => y.sales - x.sales)

    return {
      held, completed, booked, a, newPartners, returning: partnersInRange.size - newPartners.length, nonprofits, donations,
      leads, contacted, responded, leadBooked, byType, byPartner, orgName,
      cbBooked: booked.filter(isColorBar).length, cbDone: completed.filter(isColorBar).length,
    }
  }, [data, f, t])

  if (!data || !r) return <Loading />
  const rows = [...r.completed].sort((x, y) => {
    const a = metrics(x), b = metrics(y)
    if (sort === 'date') return (localDay(x.start_at) ?? '').localeCompare(localDay(y.start_at) ?? '')
    const k = { sales: 'totalSales', giveback: 'giveback', spt: 'spt', goal: 'goalAttainment' }[sort] as 'totalSales'
    return (b[k] ?? -1) - (a[k] ?? -1)
  })

  function exportReport() {
    downloadCsv(
      `results-${label.replace(/\s/g, '-')}`,
      rows.map((e) => {
        const m = metrics(e)
        return {
          event: e.title, date: localDay(e.start_at), types: e.event_types, partner: r!.orgName.get(e.organization_id ?? '') ?? '',
          sales_goal: e.sales_goal, instore: e.instore_sales, online: e.online_sales, total: m.totalSales, goal_attainment: m.goalAttainment?.toFixed(2),
          giveback: m.giveback?.toFixed(2), transactions: e.transactions, spt: m.spt?.toFixed(2), upt: m.upt?.toFixed(2),
          rsvps: e.rsvp_count, attendance: e.actual_attendance, expenses: e.expenses, worth_repeating: e.worth_repeating,
          went_well: e.went_well, didnt_work: e.didnt_work, do_differently: e.do_differently,
        }
      }),
    )
  }

  return (
    <div>
      <PageHeader
        title="Results"
        sub={label}
        actions={
          <>
            <Select className="!w-auto" options={[{ value: 'month', label: 'Month' }, { value: 'quarter', label: 'Quarter' }, { value: 'year', label: 'Year' }]} value={period} onChange={(e) => setPeriod(e.target.value as Period)} />
            <Button onClick={() => step(-1)}>‹</Button>
            <Button onClick={() => step(1)}>›</Button>
            <Button onClick={exportReport}>Export CSV</Button>
            <Button onClick={() => window.print()}>Print</Button>
          </>
        }
      />
      <p className="mb-3 text-xs text-stone-500">Sales metrics count completed events dated in this period. "Booked" counts events confirmed during the period.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        <Stat label="Events booked" value={r.booked.length} />
        <Stat label="Events completed" value={r.completed.length} sub={`${r.held.length} scheduled`} />
        <Stat label="Color Bar" value={`${r.cbBooked} / ${r.cbDone}`} sub="booked / completed" />
        <Stat label="Event sales" value={money(r.a.sales)} sub={`${money(r.a.instore)} store · ${money(r.a.online)} online`} />
        <Stat label="Goal attainment" value={pct(r.a.goalAtt)} sub={r.a.goal ? `of ${money(r.a.goal)}` : 'no goals set'} />
        <Stat label="Giveback" value={money(r.a.giveback)} sub={`${r.nonprofits.size} nonprofits supported`} />
        <Stat label="Transactions" value={num(r.a.tx, 0)} />
        <Stat label="SPT" value={money(r.a.spt, 2)} />
        <Stat label="UPT" value={num(r.a.upt, 2)} />
        <Stat label="Attendance" value={num(r.a.att, 0)} sub={r.a.attRate != null ? `${pct(r.a.attRate)} of RSVPs` : undefined} />
        <Stat label="Expenses" value={money(r.a.cost)} />
        <Stat label="In-kind donations" value={r.donations.length} sub={money(r.donations.reduce((s, d) => s + (d.retail_value ?? 0), 0)) + ' retail'} />
        <Stat label="New partners" value={r.newPartners.length} sub={`${r.returning} returning`} />
        <Stat label="Leads" value={r.leads.length} sub={`${r.contacted.length} contacted`} />
        <Stat label="Response rate" value={pct(r.contacted.length ? r.responded.length / r.contacted.length : null)} />
        <Stat label="Lead → booking" value={pct(r.leads.length ? r.leadBooked.length / r.leads.length : null)} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="By event type">
          <Table
            head={['Type', 'Events', 'Sales', 'Goal %', 'Giveback', 'SPT']}
            rows={r.byType.map((x) => [x.type, `${x.completed}/${x.count}`, money(x.sales), pct(x.goalAtt), money(x.giveback), money(x.spt, 2)])}
          />
        </Card>
        <Card title="By partner">
          <Table
            head={['Partner', 'Events', 'Sales', 'Giveback', '']}
            rows={r.byPartner.map((x) => [
              <Link className="text-amber-800 hover:underline" to={`/partners/${x.id}`}>
                {x.name}
              </Link>,
              x.count,
              money(x.sales),
              money(x.giveback),
              x.repeat ? 'returning' : 'new',
            ])}
          />
        </Card>
      </div>

      <Card
        className="mt-5"
        title="Event comparison"
        action={<Select className="!w-auto !py-1 text-xs" options={[{ value: 'date', label: 'By date' }, { value: 'sales', label: 'By sales' }, { value: 'goal', label: 'By goal %' }, { value: 'giveback', label: 'By giveback' }, { value: 'spt', label: 'By SPT' }]} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} />}
      >
        <Table
          head={['Event', 'Date', 'Sales', 'Goal %', 'Giveback', 'SPT', 'Att.', 'Again?']}
          rows={rows.map((e) => {
            const m = metrics(e)
            return [
              <Link className="text-amber-800 hover:underline" to={`/events/${e.id}`}>
                {e.title}
              </Link>,
              format(new Date(e.start_at!), 'MMM d'),
              money(m.totalSales),
              pct(m.goalAttainment),
              hasGiveback(e) ? money(m.giveback) : '—',
              money(m.spt, 2),
              num(e.actual_attendance, 0),
              e.worth_repeating ?? '—',
            ]
          })}
        />
      </Card>

      {rows.some((e) => e.went_well || e.didnt_work || e.do_differently) && (
        <Card className="mt-5" title="Lessons learned">
          <ul className="space-y-3 text-sm">
            {rows
              .filter((e) => e.went_well || e.didnt_work || e.do_differently)
              .map((e) => (
                <li key={e.id}>
                  <div className="font-medium">{e.title}</div>
                  {e.went_well && <p><span className="text-emerald-700">✓</span> {e.went_well}</p>}
                  {e.didnt_work && <p><span className="text-red-600">✗</span> {e.didnt_work}</p>}
                  {e.do_differently && <p><span className="text-amber-700">→</span> {e.do_differently}</p>}
                </li>
              ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return <p className="py-4 text-center text-sm text-stone-400">No completed events in this period.</p>
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-stone-500">
            {head.map((h) => (
              <th key={h} className="whitespace-nowrap pb-2 pr-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="whitespace-nowrap py-1.5 pr-3">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
