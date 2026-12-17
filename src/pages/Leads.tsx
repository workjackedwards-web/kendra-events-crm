import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Interactions from '../components/Interactions'
import TemplateUse from '../components/TemplateUse'
import ImportButton from '../components/ImportDialog'
import { Badge, Button, Card, Chips, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, Select, Textarea, cx } from '../components/ui'
import { all, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { Lead, Organization } from '../lib/types'
import { EVENT_TYPES, LEAD_CLOSED, LEAD_SOURCES, LEAD_STATUSES, TYPE_COLORS } from '../lib/constants'
import { needsFollowUp } from '../lib/rules'
import { addDaysYmd, fmtShort, fromLocalInput, relLabel, toLocalInput, today } from '../lib/dates'
import { downloadCsv } from '../lib/csv'
import type { EventDraft } from '../components/EventForm'

const leadColor: Record<string, string> = {
  New: 'bg-sky-100 text-sky-800',
  Contacted: 'bg-indigo-100 text-indigo-800',
  'Awaiting response': 'bg-yellow-100 text-yellow-800',
  'Follow-up needed': 'bg-orange-100 text-orange-800',
  'In discussion': 'bg-violet-100 text-violet-800',
  Booked: 'bg-emerald-100 text-emerald-800',
  'Not interested': 'bg-stone-200 text-stone-600',
  Lost: 'bg-stone-200 text-stone-600',
}

export default function Leads() {
  const nav = useNavigate()
  const { data, reload } = useLoad(async () => ({
    leads: await all<Lead>('leads'),
    orgs: await all<Organization>('organizations', 'name', true),
  }))
  const [status, setStatus] = useState('open')
  const [type, setType] = useState('')
  const [batch, setBatch] = useState('')
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<Partial<Lead> | null>(null)
  const [bulkOpen, setBulkOpen] = useState(false)

  const batches = useMemo(() => Array.from(new Set((data?.leads ?? []).map((l) => l.batch).filter(Boolean) as string[])).sort(), [data])
  const list = useMemo(() => {
    if (!data) return []
    return data.leads
      .filter((l) => {
        if (status === 'open' && LEAD_CLOSED.includes(l.status)) return false
        if (status === 'followup' && !needsFollowUp(l)) return false
        if (status && !['open', 'followup', 'all'].includes(status) && l.status !== status) return false
        if (type && !l.event_types.includes(type)) return false
        if (batch && l.batch !== batch) return false
        if (q && !`${l.name} ${l.contact_name ?? ''} ${l.email ?? ''} ${l.notes ?? ''} ${l.occasion ?? ''}`.toLowerCase().includes(q.toLowerCase())) return false
        return true
      })
      .sort((a, b) => (a.next_follow_up ?? '9999').localeCompare(b.next_follow_up ?? '9999'))
  }, [data, status, type, batch, q])

  if (!data) return <Loading />
  const batchStats = batch
    ? LEAD_STATUSES.map((s) => [s, data.leads.filter((l) => l.batch === batch && l.status === s).length] as const).filter(([, n]) => n)
    : []

  async function bulk(patch: Partial<Lead>) {
    must(await supabase.from('leads').update(patch).in('id', [...selected]))
    setSelected(new Set())
    reload()
  }
  function convert(l: Lead) {
    const draft: Partial<EventDraft> = {
      title: l.occasion ? `${l.name} – ${l.occasion}` : l.name,
      event_types: l.event_types,
      organization_id: l.organization_id,
      host_name: l.contact_name || l.name,
      host_email: l.email,
      host_phone: l.phone,
      occasion: l.occasion,
      est_guests: l.guest_estimate,
      start_at: l.desired_date ? new Date(`${l.desired_date}T18:00`).toISOString() : null,
      status: 'Confirmed',
      notes: l.notes,
    }
    nav('/events/new', { state: { draft, leadId: l.id } })
  }

  return (
    <div>
      <PageHeader
        title="Outreach & leads"
        sub="Potential bookings, Color Bar leads, raffle winners and inquiries"
        actions={
          <>
            <Button onClick={() => downloadCsv('leads', list as unknown as Record<string, unknown>[])}>Export CSV</Button>
            <ImportButton target="leads" onDone={reload} />
            <Button onClick={() => setBulkOpen(true)}>Bulk add</Button>
            <Button variant="primary" onClick={() => setEditing({ status: 'New', event_types: [], initial_contact_date: today() })}>
              + Lead
            </Button>
          </>
        }
      />
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Select
          options={[{ value: 'open', label: 'Open leads' }, { value: 'followup', label: 'Needs follow-up' }, { value: 'all', label: 'All' }, ...LEAD_STATUSES.map((s) => ({ value: s, label: s }))]}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        />
        <Select placeholder="All types" options={EVENT_TYPES} value={type} onChange={(e) => setType(e.target.value)} />
        <Select placeholder="All batches" options={batches} value={batch} onChange={(e) => setBatch(e.target.value)} />
        <Input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {batch && (
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          <span className="font-medium text-stone-600">{batch}:</span>
          {batchStats.map(([s, n]) => (
            <Badge key={s} className={leadColor[s]}>
              {n} {s.toLowerCase()}
            </Badge>
          ))}
        </div>
      )}
      {selected.size > 0 && (
        <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2 text-sm">
          <span className="px-1">{selected.size} selected</span>
          <Button size="sm" onClick={() => bulk({ status: 'Awaiting response', last_contacted: today(), next_follow_up: addDaysYmd(today(), 3) })}>
            Mark emailed today (follow up in 3 days)
          </Button>
          <Select
            className="!w-auto !py-1 text-xs"
            placeholder="Set status…"
            options={LEAD_STATUSES}
            value=""
            onChange={(e) => e.target.value && bulk({ status: e.target.value })}
          />
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}
      <Card className="!p-0">
        {list.length === 0 ? (
          <Empty>No leads here.</Empty>
        ) : (
          <ul className="divide-y divide-stone-100">
            {list.map((l) => {
              const fu = needsFollowUp(l)
              return (
                <li key={l.id} className="flex items-start gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    className="mt-1.5 h-4 w-4 accent-amber-600"
                    checked={selected.has(l.id)}
                    onChange={() => {
                      const s = new Set(selected)
                      if (s.has(l.id)) s.delete(l.id)
                      else s.add(l.id)
                      setSelected(s)
                    }}
                  />
                  <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(l)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{l.name}</span>
                      <Badge className={leadColor[l.status]}>{l.status}</Badge>
                      {fu && <Badge className="bg-red-100 text-red-700">follow up</Badge>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-stone-500">
                      {l.event_types.map((t) => (
                        <span key={t} className={cx('rounded px-1', TYPE_COLORS[t])}>
                          {t}
                        </span>
                      ))}
                      {l.source && <span>{l.source}</span>}
                      {l.batch && <span>· {l.batch}</span>}
                      {l.last_contacted && <span>last contact {relLabel(l.last_contacted)}</span>}
                      {l.next_follow_up && <span className={cx(l.next_follow_up <= today() && 'font-medium text-red-600')}>next {fmtShort(l.next_follow_up)}</span>}
                    </div>
                  </button>
                  {!LEAD_CLOSED.includes(l.status) && (
                    <Button size="sm" onClick={() => convert(l)}>
                      Book →
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <LeadEditor lead={editing} orgs={data.orgs} batches={batches} onClose={() => setEditing(null)} onSaved={reload} onConvert={convert} />
      <BulkAdd open={bulkOpen} onClose={() => setBulkOpen(false)} onSaved={reload} />
    </div>
  )
}

type EditorProps = { lead: Partial<Lead> | null; orgs: Organization[]; batches: string[]; onClose: () => void; onSaved: () => void; onConvert: (l: Lead) => void }
function LeadEditor(props: EditorProps) {
  if (!props.lead) return null
  return <LeadEditorInner key={props.lead.id ?? 'new'} {...props} lead={props.lead} />
}

function LeadEditorInner({ lead, orgs, batches, onClose, onSaved, onConvert }: EditorProps & { lead: Partial<Lead> }) {
  const [d, setD] = useState<Partial<Lead>>(lead)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'info' | 'log' | 'email'>('info')
  const set = (k: keyof Lead, v: unknown) => setD({ ...d, [k]: v === '' ? null : v })
  const txt = (k: keyof Lead) => ({ value: (d[k] as string) ?? '', onChange: (e: { target: { value: string } }) => set(k, e.target.value) })

  async function save(close = true) {
    if (!d.name) return setError('Name is required.')
    const row: Record<string, unknown> = { ...d }
    for (const k of ['id', 'created_at', 'updated_at', 'owner_id']) delete row[k]
    const res = d.id ? await supabase.from('leads').update(row).eq('id', d.id).select().single() : await supabase.from('leads').insert(row).select().single()
    if (res.error) return setError(res.error.message)
    onSaved()
    if (close) onClose()
    else setD(res.data as Lead)
  }
  async function makePartner() {
    const org = must(
      await supabase
        .from('organizations')
        .insert({ name: d.name, contact_name: d.contact_name, email: d.email, phone: d.phone, how_found: d.source, potential_event_types: d.event_types ?? [], initial_outreach_date: d.initial_contact_date, last_contacted: d.last_contacted, next_follow_up: d.next_follow_up })
        .select()
        .single(),
    ) as Organization
    setD({ ...d, organization_id: org.id })
  }
  async function remove() {
    if (!d.id || !confirm('Delete this lead?')) return
    must(await supabase.from('leads').delete().eq('id', d.id))
    onSaved()
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={d.id ? d.name ?? 'Lead' : 'New lead'} wide>
      <ErrorNote error={error} />
      {d.id && (
        <div className="mb-3 flex gap-1 text-sm">
          {(['info', 'log', 'email'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cx('rounded-lg px-3 py-1', tab === t ? 'bg-stone-900 text-white' : 'bg-stone-100')}>
              {t === 'info' ? 'Details' : t === 'log' ? 'Communication' : 'Email'}
            </button>
          ))}
        </div>
      )}
      {tab === 'info' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name (person or organization)" className="sm:col-span-2">
            <Input autoFocus {...txt('name')} />
          </Field>
          <Field div label="Interested in" className="sm:col-span-2">
            <Chips options={EVENT_TYPES} value={d.event_types ?? []} onChange={(v) => set('event_types', v)} colors={TYPE_COLORS} />
          </Field>
          <Field label="Status">
            <Select options={LEAD_STATUSES} value={d.status ?? 'New'} onChange={(e) => set('status', e.target.value)} />
          </Field>
          <Field label="Source">
            <Select placeholder="—" options={LEAD_SOURCES} {...txt('source')} />
          </Field>
          <Field label="Contact person">
            <Input {...txt('contact_name')} />
          </Field>
          <Field label="Batch / campaign" hint="Group raffle winners or an outreach push">
            <Input list="batches" {...txt('batch')} placeholder="e.g. Dec raffle winners" />
            <datalist id="batches">
              {batches.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </Field>
          <Field label="Email">
            <Input type="email" {...txt('email')} />
          </Field>
          <Field label="Phone">
            <Input type="tel" {...txt('phone')} />
          </Field>
          <Field label="Occasion">
            <Input {...txt('occasion')} />
          </Field>
          <Field label="Birthday (if a birthday party)">
            <Input {...txt('birthday')} />
          </Field>
          <Field label="Desired date">
            <Input type="date" {...txt('desired_date')} />
          </Field>
          <Field label="Estimated guests">
            <Input type="number" value={d.guest_estimate ?? ''} onChange={(e) => set('guest_estimate', e.target.value ? Number(e.target.value) : null)} />
          </Field>
          <Field label="Initial contact">
            <Input type="date" {...txt('initial_contact_date')} />
          </Field>
          <Field label="Last contacted">
            <Input type="date" {...txt('last_contacted')} />
          </Field>
          <Field div label="Next follow-up">
            <div className="flex gap-1">
              <Input type="date" {...txt('next_follow_up')} />
              {[3, 7].map((n) => (
                <Button key={n} size="sm" type="button" onClick={() => set('next_follow_up', addDaysYmd(today(), n))}>
                  +{n}d
                </Button>
              ))}
            </div>
          </Field>
          <Field label="Call / meeting">
            <Input type="datetime-local" value={toLocalInput(d.meeting_date)} onChange={(e) => set('meeting_date', fromLocalInput(e.target.value))} />
          </Field>
          <Field div label="Linked partner">
            <div className="flex gap-1">
              <Select placeholder="None" options={orgs.map((o) => ({ value: o.id, label: o.name }))} {...txt('organization_id')} />
              {!d.organization_id && d.name && (
                <Button size="sm" type="button" onClick={makePartner} title="Create a partner record from this lead">
                  + Partner
                </Button>
              )}
            </div>
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea {...txt('notes')} />
          </Field>
          <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
            {d.id ? (
              <Button variant="danger" onClick={remove}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {d.id && !LEAD_CLOSED.includes(d.status ?? '') && (
                <Button
                  onClick={async () => {
                    await save(false)
                    onConvert(d as Lead)
                  }}
                >
                  Convert to event →
                </Button>
              )}
              <Button variant="primary" onClick={() => save()}>
                Save
              </Button>
            </div>
          </div>
        </div>
      )}
      {tab === 'log' && d.id && <Interactions filter={{ lead_id: d.id }} touch={onSaved} />}
      {tab === 'email' && d.id && <TemplateUse ctx={{ lead: d as Lead, org: orgs.find((o) => o.id === d.organization_id) }} to={d.email} />}
    </Modal>
  )
}

function BulkAdd({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState('')
  const [batch, setBatch] = useState('')
  const [source, setSource] = useState('In-store raffle')
  const [types, setTypes] = useState<string[]>(['Color Bar Party'])
  const [error, setError] = useState<string | null>(null)
  const rows = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const parts = l.split(/[,\t]/).map((x) => x.trim())
      const email = parts.find((p) => p.includes('@')) ?? null
      const phone = parts.find((p) => /\d{3}.*\d{4}/.test(p) && !p.includes('@')) ?? null
      const name = parts.find((p) => p !== email && p !== phone) ?? email ?? l
      return { name, email, phone }
    })
  async function save() {
    if (!rows.length) return setError('Paste at least one line.')
    const res = await supabase
      .from('leads')
      .insert(rows.map((r) => ({ ...r, batch: batch || null, source, event_types: types, status: 'New', initial_contact_date: today() })))
    if (res.error) return setError(res.error.message)
    setText('')
    onSaved()
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="Bulk add leads">
      <ErrorNote error={error} />
      <div className="space-y-3">
        <Field label="One per line: name, email, phone" hint={`${rows.length} lead(s) detected`}>
          <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Jane Smith, jane@email.com, 843-555-0100\nAmy Lee, amy@email.com'} />
        </Field>
        <Field label="Batch name">
          <Input value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="e.g. Dec raffle winners" />
        </Field>
        <Field label="Source">
          <Select options={LEAD_SOURCES} value={source} onChange={(e) => setSource(e.target.value)} />
        </Field>
        <Field div label="Interested in">
          <Chips options={EVENT_TYPES} value={types} onChange={setTypes} colors={TYPE_COLORS} />
        </Field>
        <div className="flex justify-end">
          <Button variant="primary" onClick={save}>
            Add {rows.length || ''} leads
          </Button>
        </div>
      </div>
    </Modal>
  )
}
