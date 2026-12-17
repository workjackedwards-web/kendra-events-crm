import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import OrgForm, { orgRow } from '../components/OrgForm'
import Interactions from '../components/Interactions'
import Documents from '../components/Documents'
import TemplateUse from '../components/TemplateUse'
import { Badge, Button, Card, Empty, ErrorNote, Loading, Tabs } from '../components/ui'
import { useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { Donation, EventRec, Lead, Organization } from '../lib/types'
import { TYPE_COLORS, statusColor } from '../lib/constants'
import { fmtDate } from '../lib/dates'
import { metrics, money, pct } from '../lib/calc'
import { partnerNeedsAttention } from '../lib/rules'
import type { EventDraft } from '../components/EventForm'

export default function PartnerDetail() {
  const { id } = useParams<{ id: string }>()
  const nav = useNavigate()
  const [tab, setTab] = useState('Overview')
  const [draft, setDraft] = useState<Partial<Organization> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { data, reload } = useLoad(async () => {
    const org = must(await supabase.from('organizations').select('*').eq('id', id!).single()) as Organization
    const direct = must(await supabase.from('events').select('*').eq('organization_id', id!)) as EventRec[]
    const viaPartner = must(await supabase.from('event_partners').select('events(*)').eq('organization_id', id!)) as unknown as { events: EventRec }[]
    const map = new Map<string, EventRec>()
    for (const e of [...direct, ...viaPartner.map((p) => p.events)]) if (e) map.set(e.id, e)
    const events = [...map.values()].sort((a, b) => (b.start_at ?? '').localeCompare(a.start_at ?? ''))
    const leads = must(await supabase.from('leads').select('*').eq('organization_id', id!)) as Lead[]
    const donations = must(await supabase.from('donations').select('*').eq('organization_id', id!)) as Donation[]
    return { org, events, leads, donations }
  }, [id])

  if (!data) return <Loading />
  const { org, events, leads, donations } = data
  const totals = events.reduce(
    (a, e) => {
      const m = metrics(e)
      return { sales: a.sales + (m.totalSales ?? 0), giveback: a.giveback + (m.giveback ?? 0), att: a.att + (e.actual_attendance ?? 0) }
    },
    { sales: 0, giveback: 0, att: 0 },
  )
  const flag = partnerNeedsAttention(org)

  async function save() {
    const res = await supabase.from('organizations').update(orgRow(draft!)).eq('id', org.id)
    if (res.error) return setError(res.error.message)
    setDraft(null)
    reload()
  }
  async function remove() {
    if (!confirm(`Delete ${org.name}? Events stay but lose the link.`)) return
    must(await supabase.from('organizations').delete().eq('id', org.id))
    nav('/partners')
  }
  function newEvent() {
    const d: Partial<EventDraft> = { title: org.name, organization_id: org.id, event_types: org.potential_event_types, host_name: org.contact_name, host_email: org.email, host_phone: org.phone }
    nav('/events/new', { state: { draft: d } })
  }

  return (
    <div>
      <Link to="/partners" className="text-xs text-stone-500 hover:underline">
        ← Partners
      </Link>
      <div className="mb-4 mt-1 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl">{org.name}</h1>
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
            <Badge>{org.relationship_status}</Badge>
            {org.org_type && <Badge>{org.org_type}</Badge>}
            {flag && <Badge className="bg-red-100 text-red-700">{flag}</Badge>}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" onClick={newEvent}>
            + Event with them
          </Button>
        </div>
      </div>
      <ErrorNote error={error} />
      <Tabs tabs={['Overview', 'Edit', 'Communication', 'Files', 'Email']} value={tab} onChange={setTab} />
      {tab === 'Overview' && (
        <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          <div className="space-y-4 lg:col-span-2">
            <div className="grid grid-cols-3 gap-3">
              <Card>
                <div className="text-xs text-stone-500">Events</div>
                <div className="text-xl font-semibold">{events.length}</div>
              </Card>
              <Card>
                <div className="text-xs text-stone-500">Sales</div>
                <div className="text-xl font-semibold">{money(totals.sales)}</div>
              </Card>
              <Card>
                <div className="text-xs text-stone-500">Giveback</div>
                <div className="text-xl font-semibold">{money(totals.giveback)}</div>
              </Card>
            </div>
            <Card title="Events & results">
              {events.length === 0 ? (
                <Empty>No events yet.</Empty>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {events.map((e) => {
                    const m = metrics(e)
                    return (
                      <li key={e.id}>
                        <Link to={`/events/${e.id}`} className="flex items-center gap-3 py-2 text-sm hover:bg-stone-50">
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium">{e.title}</div>
                            <div className="text-xs text-stone-500">
                              {fmtDate(e.start_at, 'MMM d, yyyy')} · {e.event_types.map((t) => <span key={t} className={`mr-1 rounded px-1 ${TYPE_COLORS[t]}`}>{t}</span>)}
                            </div>
                          </div>
                          <div className="text-right text-xs">
                            <div>{money(m.totalSales)}</div>
                            {m.goalAttainment != null && <div className="text-stone-500">{pct(m.goalAttainment)} of goal</div>}
                            {e.worth_repeating && <div className="text-stone-500">repeat: {e.worth_repeating}</div>}
                          </div>
                          <Badge className={statusColor(e.status)}>{e.status}</Badge>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
            {(leads.length > 0 || donations.length > 0) && (
              <Card title="Leads & donation requests">
                <ul className="space-y-1 text-sm">
                  {leads.map((l) => (
                    <li key={l.id}>
                      Lead: {l.name} · <span className="text-stone-500">{l.status}</span>
                    </li>
                  ))}
                  {donations.map((d) => (
                    <li key={d.id}>
                      Donation: {d.fundraiser_name ?? d.org_name} · <span className="text-stone-500">{d.status} {d.retail_value != null && `· ${money(d.retail_value)}`}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
          <Card title="Contact">
            <dl className="space-y-2 text-sm">
              {(
                [
                  ['Contact', [org.contact_name, org.contact_title].filter(Boolean).join(', ')],
                  ['Email', org.email && <a className="text-amber-800 underline" href={`mailto:${org.email}`}>{org.email}</a>],
                  ['Phone', org.phone && <a className="text-amber-800 underline" href={`tel:${org.phone}`}>{org.phone}</a>],
                  ['Website', org.website && <a className="break-all text-amber-800 underline" href={org.website} target="_blank" rel="noreferrer">{org.website}</a>],
                  ['Social', org.social],
                  ['Found via', org.how_found],
                  ['Response', org.response_status],
                  ['First outreach', fmtDate(org.initial_outreach_date, 'MMM d, yyyy')],
                  ['Last contacted', fmtDate(org.last_contacted, 'MMM d, yyyy')],
                  ['Next follow-up', fmtDate(org.next_follow_up, 'MMM d, yyyy')],
                  ['EIN', org.ein],
                  ['Check payable to', org.check_payable_to],
                  ['Mailing address', org.mailing_address],
                  ['Event ideas', org.potential_event_types.join(', ')],
                  ['Future opportunities', org.future_opportunities],
                  ['Notes', org.notes],
                ] as [string, React.ReactNode][]
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-stone-500">{k}</dt>
                    <dd className="whitespace-pre-wrap">{v}</dd>
                  </div>
                ))}
            </dl>
          </Card>
        </div>
      )}
      {tab === 'Edit' && (
        <Card>
          <OrgForm value={draft ?? org} onChange={setDraft} />
          <div className="mt-4 flex justify-between">
            <Button variant="danger" onClick={remove}>
              Delete partner
            </Button>
            <Button variant="primary" disabled={!draft} onClick={save}>
              Save
            </Button>
          </div>
        </Card>
      )}
      {tab === 'Communication' && (
        <Card title="Communication history">
          <Interactions filter={{ organization_id: org.id }} touch={reload} />
        </Card>
      )}
      {tab === 'Files' && (
        <Card title="Logos, documents & links">
          <Documents filter={{ organization_id: org.id }} />
        </Card>
      )}
      {tab === 'Email' && (
        <Card title="Email from template">
          <TemplateUse ctx={{ org }} to={org.email} />
        </Card>
      )}
    </div>
  )
}
