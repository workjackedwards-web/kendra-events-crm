import type { Organization } from '../lib/types'
import { EVENT_TYPES, LEAD_SOURCES, ORG_TYPES, RELATIONSHIP_STATUSES, RESPONSE_STATUSES, TYPE_COLORS } from '../lib/constants'
import { addDaysYmd, today } from '../lib/dates'
import { Button, Chips, Field, Input, Select, Textarea } from './ui'

export default function OrgForm({ value: d, onChange }: { value: Partial<Organization>; onChange: (v: Partial<Organization>) => void }) {
  const set = (k: keyof Organization, v: unknown) => onChange({ ...d, [k]: v === '' ? null : v })
  const txt = (k: keyof Organization) => ({ value: (d[k] as string) ?? '', onChange: (e: { target: { value: string } }) => set(k, e.target.value) })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Organization / business name" className="sm:col-span-2">
        <Input autoFocus {...txt('name')} />
      </Field>
      <Field label="Type">
        <Select placeholder="—" options={ORG_TYPES} {...txt('org_type')} />
      </Field>
      <Field label="Relationship">
        <Select options={RELATIONSHIP_STATUSES} value={d.relationship_status ?? 'Prospect'} onChange={(e) => set('relationship_status', e.target.value)} />
      </Field>
      <Field label="Contact name">
        <Input {...txt('contact_name')} />
      </Field>
      <Field label="Contact title">
        <Input {...txt('contact_title')} />
      </Field>
      <Field label="Email">
        <Input type="email" {...txt('email')} />
      </Field>
      <Field label="Phone">
        <Input type="tel" {...txt('phone')} />
      </Field>
      <Field label="Website">
        <Input type="url" {...txt('website')} />
      </Field>
      <Field label="Social">
        <Input {...txt('social')} placeholder="@handle" />
      </Field>
      <Field label="How I found them">
        <Select placeholder="—" options={LEAD_SOURCES} {...txt('how_found')} />
      </Field>
      <Field label="Response status">
        <Select placeholder="—" options={RESPONSE_STATUSES} {...txt('response_status')} />
      </Field>
      <Field div label="Potential event types" className="sm:col-span-2">
        <Chips options={EVENT_TYPES} value={d.potential_event_types ?? []} onChange={(v) => set('potential_event_types', v)} colors={TYPE_COLORS} />
      </Field>
      <Field label="Initial outreach">
        <Input type="date" {...txt('initial_outreach_date')} />
      </Field>
      <Field label="Last contacted">
        <Input type="date" {...txt('last_contacted')} />
      </Field>
      <Field div label="Next follow-up" className="sm:col-span-2">
        <div className="flex gap-1">
          <Input type="date" {...txt('next_follow_up')} />
          {[7, 30, 90].map((n) => (
            <Button key={n} size="sm" type="button" onClick={() => set('next_follow_up', addDaysYmd(today(), n))}>
              +{n}d
            </Button>
          ))}
        </div>
      </Field>
      <Field label="EIN">
        <Input {...txt('ein')} />
      </Field>
      <Field label="Check payable to">
        <Input {...txt('check_payable_to')} />
      </Field>
      <Field label="Mailing address" className="sm:col-span-2">
        <Input {...txt('mailing_address')} />
      </Field>
      <Field label="Future opportunities" className="sm:col-span-2">
        <Textarea {...txt('future_opportunities')} />
      </Field>
      <Field label="Notes" className="sm:col-span-2">
        <Textarea {...txt('notes')} />
      </Field>
    </div>
  )
}

export function orgRow(d: Partial<Organization>) {
  const r: Record<string, unknown> = { ...d }
  for (const k of ['id', 'created_at', 'updated_at', 'owner_id']) delete r[k]
  return r
}
