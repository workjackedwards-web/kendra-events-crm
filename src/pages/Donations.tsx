import { useState } from 'react'
import TemplateUse from '../components/TemplateUse'
import ImportButton from '../components/ImportDialog'
import { Badge, Button, Card, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, Select, Textarea, cx } from '../components/ui'
import { all, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { Donation, Organization } from '../lib/types'
import { APPROVAL_STATUSES, DONATION_OPEN, DONATION_STATUSES } from '../lib/constants'
import { fmtShort, today } from '../lib/dates'
import { money } from '../lib/calc'
import { downloadCsv } from '../lib/csv'

const color: Record<string, string> = {
  New: 'bg-sky-100 text-sky-800',
  Reviewing: 'bg-yellow-100 text-yellow-800',
  Approved: 'bg-violet-100 text-violet-800',
  Ready: 'bg-amber-100 text-amber-800',
  Fulfilled: 'bg-emerald-100 text-emerald-800',
  Declined: 'bg-stone-200 text-stone-600',
}

export default function Donations() {
  const { data, reload } = useLoad(async () => ({ donations: await all<Donation>('donations'), orgs: await all<Organization>('organizations', 'name', true) }))
  const [filter, setFilter] = useState('open')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Partial<Donation> | null>(null)
  if (!data) return <Loading />
  const list = data.donations
    .filter((d) => (filter === 'open' ? DONATION_OPEN.includes(d.status) : filter === 'all' ? true : d.status === filter))
    .filter((d) => !q || `${d.org_name} ${d.fundraiser_name ?? ''} ${d.submittable_no ?? ''} ${d.sku ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))
  const fulfilled = data.donations.filter((d) => d.status === 'Fulfilled')
  const yr = String(new Date().getFullYear())
  const ytd = fulfilled.filter((d) => (d.fulfilled_date ?? '').startsWith(yr))

  return (
    <div>
      <PageHeader
        title="In-kind donations"
        sub={`${ytd.length} fulfilled this year · ${money(ytd.reduce((a, d) => a + (d.retail_value ?? 0), 0))} retail value`}
        actions={
          <>
            <Button onClick={() => downloadCsv('donations', list as unknown as Record<string, unknown>[])}>Export CSV</Button>
            <ImportButton target="donations" onDone={reload} />
            <Button variant="primary" onClick={() => setEditing({ status: 'New', submitted_date: today() })}>
              + Request
            </Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:w-1/2">
        <Select options={[{ value: 'open', label: 'Open' }, { value: 'all', label: 'All' }, ...DONATION_STATUSES.map((s) => ({ value: s, label: s }))]} value={filter} onChange={(e) => setFilter(e.target.value)} />
        <Input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card className="!p-0">
        {list.length === 0 ? (
          <Empty>No requests here.</Empty>
        ) : (
          <ul className="divide-y divide-stone-100">
            {list.map((d) => (
              <li key={d.id}>
                <button onClick={() => setEditing(d)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-stone-50">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{d.org_name}</span>
                      <Badge className={color[d.status]}>{d.status}</Badge>
                      {d.future_partner && <Badge className="bg-rose-100 text-rose-800">future KGB?</Badge>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-stone-500">
                      {d.fundraiser_name && <span>{d.fundraiser_name}</span>}
                      {d.submittable_no && <span>#{d.submittable_no}</span>}
                      {d.jewelry && <span>{d.jewelry}</span>}
                      {d.retail_value != null && <span>{money(d.retail_value)}</span>}
                    </div>
                  </div>
                  {d.deadline && <span className={cx('text-xs', DONATION_OPEN.includes(d.status) && d.deadline < today() ? 'font-medium text-red-600' : 'text-stone-500')}>due {fmtShort(d.deadline)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <DonationEditor d={editing} orgs={data.orgs} onClose={() => setEditing(null)} onSaved={reload} />
    </div>
  )
}

type P = { d: Partial<Donation> | null; orgs: Organization[]; onClose: () => void; onSaved: () => void }
function DonationEditor(p: P) {
  if (!p.d) return null
  return <Inner key={p.d.id ?? 'new'} {...p} d={p.d} />
}
function Inner({ d: init, orgs, onClose, onSaved }: P & { d: Partial<Donation> }) {
  const [d, setD] = useState(init)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'info' | 'email'>('info')
  const set = (k: keyof Donation, v: unknown) => setD({ ...d, [k]: v === '' ? null : v })
  const txt = (k: keyof Donation) => ({ value: (d[k] as string) ?? '', onChange: (e: { target: { value: string } }) => set(k, e.target.value) })
  const date = (k: keyof Donation) => ({ type: 'date', ...txt(k) })

  async function save() {
    if (!d.org_name) return setError('Organization name is required.')
    const row: Record<string, unknown> = { ...d }
    for (const k of ['id', 'created_at', 'updated_at', 'owner_id']) delete row[k]
    if (d.status === 'Fulfilled' && !d.fulfilled_date) row.fulfilled_date = today()
    const res = d.id ? await supabase.from('donations').update(row).eq('id', d.id) : await supabase.from('donations').insert(row)
    if (res.error) return setError(res.error.message)
    onSaved()
    onClose()
  }
  async function remove() {
    if (!confirm('Delete this request?')) return
    must(await supabase.from('donations').delete().eq('id', d.id!))
    onSaved()
    onClose()
  }
  async function makePartner() {
    const org = must(await supabase.from('organizations').insert({ name: d.org_name, contact_name: d.contact_name, email: d.email, phone: d.phone, ein: d.ein, org_type: 'Nonprofit', how_found: 'Inbound inquiry', potential_event_types: ['KGB In-Store'] }).select().single()) as Organization
    setD({ ...d, organization_id: org.id, future_partner: true })
  }

  return (
    <Modal open onClose={onClose} title={d.id ? d.org_name ?? 'Donation' : 'New donation request'} wide>
      <ErrorNote error={error} />
      {d.id && (
        <div className="mb-3 flex gap-1 text-sm">
          {(['info', 'email'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cx('rounded-lg px-3 py-1', tab === t ? 'bg-stone-900 text-white' : 'bg-stone-100')}>
              {t === 'info' ? 'Details' : 'Email'}
            </button>
          ))}
        </div>
      )}
      {tab === 'email' ? (
        <TemplateUse ctx={{ donation: d as Donation, org: orgs.find((o) => o.id === d.organization_id) }} to={d.email} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Organization">
            <Input autoFocus {...txt('org_name')} />
          </Field>
          <Field div label="Linked partner">
            <div className="flex gap-1">
              <Select placeholder="None" options={orgs.map((o) => ({ value: o.id, label: o.name }))} {...txt('organization_id')} />
              {!d.organization_id && d.org_name && (
                <Button size="sm" type="button" onClick={makePartner}>
                  + Partner
                </Button>
              )}
            </div>
          </Field>
          <Field label="Contact name">
            <Input {...txt('contact_name')} />
          </Field>
          <Field label="Email">
            <Input type="email" {...txt('email')} />
          </Field>
          <Field label="Phone">
            <Input type="tel" {...txt('phone')} />
          </Field>
          <Field label="EIN">
            <Input {...txt('ein')} />
          </Field>
          <Field label="Submittable #">
            <Input {...txt('submittable_no')} />
          </Field>
          <Field label="Submitted">
            <Input {...date('submitted_date')} />
          </Field>
          <Field label="Fundraiser name">
            <Input {...txt('fundraiser_name')} />
          </Field>
          <Field label="Fundraiser date">
            <Input {...date('fundraiser_date')} />
          </Field>
          <Field label="Status">
            <Select options={DONATION_STATUSES} value={d.status ?? 'New'} onChange={(e) => set('status', e.target.value)} />
          </Field>
          <Field label="Approval">
            <Select placeholder="—" options={APPROVAL_STATUSES} {...txt('approval_status')} />
          </Field>
          <Field label="Donation deadline">
            <Input {...date('deadline')} />
          </Field>
          <Field label="Pickup or shipping">
            <Select placeholder="—" options={['Pickup', 'Shipping']} {...txt('delivery')} />
          </Field>
          <Field label="Selected jewelry / experience">
            <Input {...txt('jewelry')} />
          </Field>
          <Field label="SKU">
            <Input {...txt('sku')} />
          </Field>
          <Field label="Retail value">
            <Input type="number" step="any" value={d.retail_value ?? ''} onChange={(e) => set('retail_value', e.target.value === '' ? null : Number(e.target.value))} />
          </Field>
          <Field label="Notified org">
            <Input {...date('notified_date')} />
          </Field>
          <Field label="Fulfilled">
            <Input {...date('fulfilled_date')} />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" checked={!!d.future_partner} onChange={(e) => set('future_partner', e.target.checked)} /> Possible future giveback partner
          </label>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea {...txt('notes')} />
          </Field>
          <div className="flex justify-between sm:col-span-2">
            {d.id ? (
              <Button variant="danger" onClick={remove}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button variant="primary" onClick={save}>
              Save
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
