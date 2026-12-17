import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ImportButton from '../components/ImportDialog'
import { Badge, Button, Card, Empty, Input, Loading, PageHeader, Select } from '../components/ui'
import { all, useLoad } from '../lib/data'
import type { EventRec, Organization } from '../lib/types'
import { EVENT_STATUSES, EVENT_TYPES, INACTIVE_STATUSES, TYPE_COLORS, statusColor } from '../lib/constants'
import { fmtDate, fmtTime, localDay, today } from '../lib/dates'
import { metrics, money } from '../lib/calc'
import { downloadCsv } from '../lib/csv'

export default function Events() {
  const [params, setParams] = useSearchParams()
  const { data, reload } = useLoad(async () => ({
    events: await all<EventRec>('events', 'start_at', true),
    orgs: await all<Organization>('organizations', 'name', true),
  }))
  const q = params.get('q') ?? ''
  const type = params.get('type') ?? ''
  const status = params.get('status') ?? ''
  const month = params.get('month') ?? ''
  const partner = params.get('partner') ?? ''
  const when = params.get('when') ?? 'upcoming'
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }
  const [showFilters, setShowFilters] = useState(false)

  const list = useMemo(() => {
    if (!data) return []
    const orgName = new Map(data.orgs.map((o) => [o.id, o.name]))
    const t = today()
    const needle = q.toLowerCase()
    let r = data.events.filter((e) => {
      const day = localDay(e.start_at)
      if (type && !e.event_types.includes(type)) return false
      if (status && e.status !== status) return false
      if (partner && e.organization_id !== partner) return false
      if (month && (!day || !day.startsWith(month))) return false
      if (when === 'upcoming' && ((day && day < t) || INACTIVE_STATUSES.includes(e.status))) return false
      if (when === 'past' && (!day || day >= t)) return false
      if (when === 'undated' && day) return false
      if (needle) {
        const hay = [e.title, e.host_name, e.giveback_code, e.notes, e.occasion, orgName.get(e.organization_id ?? '')].join(' ').toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
    if (when === 'past') r = [...r].reverse()
    return r
  }, [data, q, type, status, partner, month, when])

  if (!data) return <Loading />
  const orgName = new Map(data.orgs.map((o) => [o.id, o.name]))

  function exportCsv() {
    downloadCsv(
      'events',
      list.map((e) => {
        const m = metrics(e)
        return {
          title: e.title,
          types: e.event_types,
          status: e.status,
          date: localDay(e.start_at),
          partner: orgName.get(e.organization_id ?? '') ?? '',
          sales_goal: e.sales_goal,
          instore_sales: e.instore_sales,
          online_sales: e.online_sales,
          total_sales: m.totalSales,
          giveback: m.giveback,
          transactions: e.transactions,
          spt: m.spt?.toFixed(2),
          upt: m.upt?.toFixed(2),
          rsvps: e.rsvp_count,
          attendance: e.actual_attendance,
          expenses: e.expenses,
          worth_repeating: e.worth_repeating,
        }
      }),
    )
  }

  return (
    <div>
      <PageHeader
        title="Events"
        sub={`${list.length} shown`}
        actions={
          <>
            <Button onClick={exportCsv}>Export CSV</Button>
            <ImportButton target="events" onDone={reload} />
            <Link to="/events/new">
              <Button variant="primary">+ New event</Button>
            </Link>
          </>
        }
      />
      <div className="mb-4 space-y-2">
        <div className="flex gap-2">
          <Input placeholder="Search name, partner, code, host…" value={q} onChange={(e) => set('q', e.target.value)} />
          <Button className="sm:hidden" onClick={() => setShowFilters(!showFilters)}>
            Filters
          </Button>
        </div>
        <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-2 gap-2 sm:grid sm:grid-cols-5`}>
          <Select options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'undated', label: 'No date' }, { value: 'all', label: 'All' }]} value={when} onChange={(e) => set('when', e.target.value)} />
          <Select placeholder="All types" options={EVENT_TYPES} value={type} onChange={(e) => set('type', e.target.value)} />
          <Select placeholder="All statuses" options={EVENT_STATUSES} value={status} onChange={(e) => set('status', e.target.value)} />
          <Input type="month" value={month} onChange={(e) => set('month', e.target.value)} />
          <Select placeholder="All partners" options={data.orgs.map((o) => ({ value: o.id, label: o.name }))} value={partner} onChange={(e) => set('partner', e.target.value)} />
        </div>
      </div>
      <Card className="!p-0">
        {list.length === 0 ? (
          <Empty>No events match.</Empty>
        ) : (
          <ul className="divide-y divide-stone-100">
            {list.map((e) => {
              const m = metrics(e)
              return (
                <li key={e.id}>
                  <Link to={`/events/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                    <div className="w-12 shrink-0 text-center">
                      {e.start_at ? (
                        <>
                          <div className="text-[10px] uppercase text-stone-500">{fmtDate(e.start_at, 'MMM')}</div>
                          <div className="text-lg font-semibold leading-none">{fmtDate(e.start_at, 'd')}</div>
                        </>
                      ) : (
                        <div className="text-xs text-stone-400">TBD</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{e.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-stone-500">
                        {e.event_types.map((t) => (
                          <Badge key={t} className={TYPE_COLORS[t]}>
                            {t}
                          </Badge>
                        ))}
                        {e.start_at && <span>{fmtTime(e.start_at)}</span>}
                        {e.organization_id && <span>· {orgName.get(e.organization_id)}</span>}
                        {e.series_id && !e.organization_id && <span className="font-medium text-orange-700">· needs partner</span>}
                      </div>
                    </div>
                    <div className="hidden text-right text-xs text-stone-500 sm:block">{m.totalSales != null && money(m.totalSales)}</div>
                    <Badge className={statusColor(e.status)}>{e.status}</Badge>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}
