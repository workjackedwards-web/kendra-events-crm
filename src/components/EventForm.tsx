import type { ReactNode } from 'react'
import type { EventRec, Organization } from '../lib/types'
import { CHECK_STATUSES, EVENT_STATUSES, EVENT_TYPES, GIVEBACK_TYPES, TYPE_COLORS } from '../lib/constants'
import { fromLocalInput, toLocalInput } from '../lib/dates'
import { hasGiveback, metrics, money } from '../lib/calc'
import { Chips, Field, Input, Select, Textarea } from './ui'

export type EventDraft = Partial<EventRec> & { title: string; event_types: string[]; status: string }

export function emptyEvent(): EventDraft {
  return { title: '', event_types: [], status: 'Tentative', location_kind: 'In-store', after_hours: false, is_private: false, new_partnership: false }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-stone-200 bg-white p-4">
      <legend className="px-1 text-sm font-semibold text-stone-800">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

export default function EventForm({ value, onChange, orgs, showResults = false }: { value: EventDraft; onChange: (v: EventDraft) => void; orgs: Organization[]; showResults?: boolean }) {
  const set = <K extends keyof EventRec>(k: K, v: EventRec[K] | null) => onChange({ ...value, [k]: v })
  const txt = (k: keyof EventRec) => ({
    value: (value[k] as string | null | undefined) ?? '',
    onChange: (e: { target: { value: string } }) => set(k, (e.target.value || null) as never),
  })
  const numb = (k: keyof EventRec) => ({
    type: 'number',
    inputMode: 'decimal' as const,
    step: 'any',
    value: value[k] == null ? '' : String(value[k]),
    onChange: (e: { target: { value: string } }) => set(k, (e.target.value === '' ? null : Number(e.target.value)) as never),
  })
  const date = (k: keyof EventRec) => ({ type: 'date', ...txt(k) })
  const types = value.event_types
  const offsite = value.location_kind === 'Off-site' || types.some((t) => ['KGB Off-Site', 'Off-Site Pop-Up', 'Second Sunday'].includes(t))
  const giveback = types.some((t) => GIVEBACK_TYPES.includes(t)) || (value.giveback_pct ?? 0) > 0
  const colorBar = types.includes('Color Bar Party')
  const corporate = types.includes('Corporate')
  const m = metrics({ ...(value as EventRec) })

  return (
    <div className="space-y-4">
      <Section title="Basics">
        <Field label="Event name" className="sm:col-span-2">
          <Input required {...txt('title')} placeholder="e.g. Giveback for Charleston Animal Society" />
        </Field>
        <Field div label="Event types (pick all that apply)" className="sm:col-span-2">
          <Chips options={EVENT_TYPES} value={types} onChange={(v) => onChange({ ...value, event_types: v })} colors={TYPE_COLORS} />
        </Field>
        <Field label="Status">
          <Select options={EVENT_STATUSES} value={value.status} onChange={(e) => set('status', e.target.value)} />
        </Field>
        <Field label="Partner / organization">
          <Select
            placeholder="None"
            options={orgs.map((o) => ({ value: o.id, label: o.name }))}
            value={value.organization_id ?? ''}
            onChange={(e) => set('organization_id', e.target.value || null)}
          />
        </Field>
        <Field label="Starts">
          <Input type="datetime-local" value={toLocalInput(value.start_at)} onChange={(e) => set('start_at', fromLocalInput(e.target.value))} />
        </Field>
        <Field label="Ends">
          <Input type="datetime-local" value={toLocalInput(value.end_at)} onChange={(e) => set('end_at', fromLocalInput(e.target.value))} />
        </Field>
        <Field label="Location">
          <Select options={['In-store', 'Off-site']} value={value.location_kind ?? 'In-store'} onChange={(e) => set('location_kind', e.target.value)} />
        </Field>
        <div className="flex items-end gap-4 pb-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!value.after_hours} onChange={(e) => set('after_hours', e.target.checked)} /> After hours
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!value.is_private} onChange={(e) => set('is_private', e.target.checked)} /> Private
          </label>
        </div>
        <Field label="Host / contact name">
          <Input {...txt('host_name')} />
        </Field>
        <Field label="Host email">
          <Input type="email" {...txt('host_email')} />
        </Field>
        <Field label="Host phone">
          <Input type="tel" {...txt('host_phone')} />
        </Field>
        <Field label="Purpose / concept">
          <Input {...txt('purpose')} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea {...txt('description')} />
        </Field>
      </Section>

      {colorBar && (
        <Section title="Color Bar party">
          <Field label="Occasion">
            <Input {...txt('occasion')} placeholder="Birthday, bachelorette, sorority…" />
          </Field>
          <Field label="Assigned stylist">
            <Input {...txt('assigned_stylist')} />
          </Field>
          <Field label="Estimated guests">
            <Input {...numb('est_guests')} />
          </Field>
          <Field label="Discounts / host incentives">
            <Input {...txt('promotions')} placeholder="15% off eligible jewelry" />
          </Field>
          <Field label="Special requests" className="sm:col-span-2">
            <Textarea {...txt('special_requests')} />
          </Field>
        </Section>
      )}

      {giveback && (
        <Section title="Giveback">
          <Field label="Giveback code">
            <Input {...txt('giveback_code')} />
          </Field>
          <Field label="Giveback %" hint="Defaults to 20% for giveback events">
            <Input {...numb('giveback_pct')} placeholder="20" />
          </Field>
          <Field label="Online code valid from">
            <Input {...date('giveback_valid_from')} />
          </Field>
          <Field label="Online code valid to">
            <Input {...date('giveback_valid_to')} />
          </Field>
          <Field label="Donation check status">
            <Select placeholder="—" options={CHECK_STATUSES} {...txt('donation_check_status')} />
          </Field>
          <Field label="Check sent">
            <Input {...date('check_sent_date')} />
          </Field>
        </Section>
      )}

      {offsite && (
        <Section title="Off-site logistics">
          <Field label="Venue name">
            <Input {...txt('venue_name')} />
          </Field>
          <Field label="Venue address">
            <Input {...txt('venue_address')} />
          </Field>
          <Field label="Day-of contact">
            <Input {...txt('day_of_contact')} placeholder="Name, phone" />
          </Field>
          <Field label="Indoor / outdoor">
            <Select placeholder="—" options={['Indoor', 'Outdoor', 'Both']} {...txt('indoor_outdoor')} />
          </Field>
          <Field label="Setup time">
            <Input {...txt('setup_time')} />
          </Field>
          <Field label="Breakdown time">
            <Input {...txt('breakdown_time')} />
          </Field>
          <Field label="Parking & unloading">
            <Input {...txt('parking_notes')} />
          </Field>
          <Field label="Table size / display space">
            <Input {...txt('table_size')} />
          </Field>
          <Field label="Transportation">
            <Input {...txt('transportation')} />
          </Field>
          <Field label="Payment equipment">
            <Input {...txt('payment_equipment')} />
          </Field>
          <Field label="Weather plan">
            <Input {...txt('weather_notes')} />
          </Field>
          <Field label="Event / participation fees">
            <Input {...numb('fees')} />
          </Field>
          <Field label="Merchandise assortment & packing list" className="sm:col-span-2">
            <Textarea {...txt('merchandise_notes')} />
          </Field>
        </Section>
      )}

      {corporate && (
        <Section title="Corporate">
          <Field label="Promo starts">
            <Input {...date('promo_start')} />
          </Field>
          <Field label="Promo ends">
            <Input {...date('promo_end')} />
          </Field>
          <Field label="Corporate memo summary" className="sm:col-span-2">
            <Textarea {...txt('corporate_memo')} />
          </Field>
          <Field label="Reporting requirements" className="sm:col-span-2">
            <Textarea {...txt('reporting_requirements')} />
          </Field>
        </Section>
      )}

      <Section title="Planning details">
        <Field label="Sales goal">
          <Input {...numb('sales_goal')} />
        </Field>
        <Field label="Expected attendance">
          <Input {...numb('expected_attendance')} />
        </Field>
        <Field label="Theme">
          <Input {...txt('theme')} />
        </Field>
        <Field label="RSVP link">
          <Input type="url" {...txt('rsvp_link')} />
        </Field>
        <Field label="Staffing">
          <Input {...txt('staffing')} />
        </Field>
        <Field label="Refreshments">
          <Input {...txt('refreshments')} />
        </Field>
        <Field label="Raffle prizes">
          <Input {...txt('raffle_prizes')} />
        </Field>
        {!colorBar && (
          <Field label="Promotional offerings">
            <Input {...txt('promotions')} />
          </Field>
        )}
        <Field label="Gifting / GWP">
          <Input {...txt('gifting')} />
        </Field>
        <Field label="Vendors">
          <Input {...txt('vendors')} />
        </Field>
        <Field label="Budget / expenses">
          <Input {...numb('expenses')} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea {...txt('notes')} />
        </Field>
        {hasGiveback(value as EventRec) && m.givebackEstimate != null && (
          <p className="text-xs text-stone-500 sm:col-span-2">Projected giveback at goal: {money(m.givebackEstimate)}</p>
        )}
      </Section>

      {showResults && <ResultsFields value={value} onChange={onChange} />}
    </div>
  )
}

export function ResultsFields({ value, onChange }: { value: EventDraft; onChange: (v: EventDraft) => void }) {
  const set = <K extends keyof EventRec>(k: K, v: EventRec[K] | null) => onChange({ ...value, [k]: v })
  const numb = (k: keyof EventRec) => ({
    type: 'number',
    inputMode: 'decimal' as const,
    step: 'any',
    value: value[k] == null ? '' : String(value[k]),
    onChange: (e: { target: { value: string } }) => set(k, (e.target.value === '' ? null : Number(e.target.value)) as never),
  })
  const txt = (k: keyof EventRec) => ({
    value: (value[k] as string | null | undefined) ?? '',
    onChange: (e: { target: { value: string } }) => set(k, (e.target.value || null) as never),
  })
  return (
    <>
      <Section title="Results">
        <Field label="In-store qualifying sales">
          <Input {...numb('instore_sales')} />
        </Field>
        <Field label="Online qualifying sales">
          <Input {...numb('online_sales')} />
        </Field>
        <Field label="Transactions">
          <Input {...numb('transactions')} />
        </Field>
        <Field label="Units">
          <Input {...numb('units')} />
        </Field>
        <Field label="RSVPs">
          <Input {...numb('rsvp_count')} />
        </Field>
        <Field label="Actual attendance">
          <Input {...numb('actual_attendance')} />
        </Field>
        <Field label="Visitors / traffic (for conversion)" hint="Optional">
          <Input {...numb('visitors')} />
        </Field>
        <Field label="Expenses">
          <Input {...numb('expenses')} />
        </Field>
      </Section>
      <Section title="Evaluation">
        <Field label="What worked well" className="sm:col-span-2">
          <Textarea {...txt('went_well')} />
        </Field>
        <Field label="What didn't work" className="sm:col-span-2">
          <Textarea {...txt('didnt_work')} />
        </Field>
        <Field label="Do differently next time" className="sm:col-span-2">
          <Textarea {...txt('do_differently')} />
        </Field>
        <Field label="Customer / host feedback" className="sm:col-span-2">
          <Textarea {...txt('customer_feedback')} />
        </Field>
        <Field label="Worth doing again?">
          <Select placeholder="—" options={['Yes', 'Maybe', 'No']} {...txt('worth_repeating')} />
        </Field>
        <Field label="Rating (1–5)">
          <Select
            placeholder="—"
            options={['1', '2', '3', '4', '5']}
            value={value.rating == null ? '' : String(value.rating)}
            onChange={(e) => set('rating', e.target.value ? Number(e.target.value) : null)}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!value.new_partnership} onChange={(e) => set('new_partnership', e.target.checked)} /> New partnership
        </label>
      </Section>
    </>
  )
}

/** Strip read-only columns before insert/update. */
export function toRow(v: EventDraft): Record<string, unknown> {
  const r: Record<string, unknown> = { ...v }
  for (const k of ['id', 'created_at', 'updated_at', 'owner_id']) delete r[k]
  return r
}
