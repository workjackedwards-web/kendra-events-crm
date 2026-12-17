import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import OrgForm, { orgRow } from '../components/OrgForm'
import ImportButton from '../components/ImportDialog'
import { Badge, Button, Card, Empty, ErrorNote, Input, Loading, Modal, PageHeader, Select } from '../components/ui'
import { all, useLoad } from '../lib/data'
import { supabase } from '../lib/supabase'
import type { EventRec, Organization } from '../lib/types'
import { ORG_TYPES, RELATIONSHIP_STATUSES } from '../lib/constants'
import { partnerNeedsAttention } from '../lib/rules'
import { fmtShort, relLabel } from '../lib/dates'
import { downloadCsv } from '../lib/csv'
import { metrics, money } from '../lib/calc'

export default function Partners() {
  const nav = useNavigate()
  const { data, reload } = useLoad(async () => ({
    orgs: await all<Organization>('organizations', 'name', true),
    events: await all<EventRec>('events'),
  }))
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [rel, setRel] = useState('')
  const [attention, setAttention] = useState(false)
  const [creating, setCreating] = useState<Partial<Organization> | null>(null)
  const [error, setError] = useState<string | null>(null)

  const stats = useMemo(() => {
    const m = new Map<string, { count: number; sales: number; giveback: number }>()
    for (const e of data?.events ?? []) {
      if (!e.organization_id) continue
      const s = m.get(e.organization_id) ?? { count: 0, sales: 0, giveback: 0 }
      const x = metrics(e)
      s.count++
      s.sales += x.totalSales ?? 0
      s.giveback += x.giveback ?? 0
      m.set(e.organization_id, s)
    }
    return m
  }, [data])

  if (!data) return <Loading />
  const list = data.orgs.filter(
    (o) =>
      (!type || o.org_type === type) &&
      (!rel || o.relationship_status === rel) &&
      (!attention || partnerNeedsAttention(o)) &&
      (!q || `${o.name} ${o.contact_name ?? ''} ${o.email ?? ''} ${o.notes ?? ''}`.toLowerCase().includes(q.toLowerCase())),
  )

  async function create() {
    if (!creating?.name) return setError('Name is required.')
    const res = await supabase.from('organizations').insert(orgRow(creating)).select('id').single()
    if (res.error) return setError(res.error.message)
    nav(`/partners/${res.data.id}`)
  }

  return (
    <div>
      <PageHeader
        title="Partners"
        sub="Organizations, businesses, nonprofits, vendors and hosts"
        actions={
          <>
            <Button onClick={() => downloadCsv('partners', list as unknown as Record<string, unknown>[])}>Export CSV</Button>
            <ImportButton target="organizations" onDone={reload} />
            <Button variant="primary" onClick={() => setCreating({ relationship_status: 'Prospect', potential_event_types: [] })}>
              + Partner
            </Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select placeholder="All types" options={ORG_TYPES} value={type} onChange={(e) => setType(e.target.value)} />
        <Select placeholder="Any relationship" options={RELATIONSHIP_STATUSES} value={rel} onChange={(e) => setRel(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={attention} onChange={(e) => setAttention(e.target.checked)} /> Needs attention
        </label>
      </div>
      <Card className="!p-0">
        {list.length === 0 ? (
          <Empty>No partners yet.</Empty>
        ) : (
          <ul className="divide-y divide-stone-100">
            {list.map((o) => {
              const s = stats.get(o.id)
              const flag = partnerNeedsAttention(o)
              return (
                <li key={o.id}>
                  <Link to={`/partners/${o.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{o.name}</span>
                        <Badge>{o.relationship_status}</Badge>
                        {flag && <Badge className="bg-red-100 text-red-700">{flag}</Badge>}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-stone-500">
                        {o.org_type && <span>{o.org_type}</span>}
                        {o.contact_name && <span>{o.contact_name}</span>}
                        {o.last_contacted && <span>last contact {relLabel(o.last_contacted)}</span>}
                        {o.next_follow_up && <span>next {fmtShort(o.next_follow_up)}</span>}
                      </div>
                    </div>
                    {s && (
                      <div className="text-right text-xs text-stone-500">
                        <div>{s.count} event{s.count > 1 ? 's' : ''}</div>
                        {s.sales > 0 && <div>{money(s.sales)}</div>}
                      </div>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <Modal open={!!creating} onClose={() => setCreating(null)} title="New partner" wide>
        <ErrorNote error={error} />
        {creating && <OrgForm value={creating} onChange={setCreating} />}
        <div className="mt-4 flex justify-end">
          <Button variant="primary" onClick={create}>
            Create
          </Button>
        </div>
      </Modal>
    </div>
  )
}
