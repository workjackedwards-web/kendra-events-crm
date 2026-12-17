import { Link, useParams } from 'react-router-dom'
import { useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import type { EventPartner, EventRec, Organization, Task } from '../lib/types'
import { fmtDate, fmtShort, fmtTime } from '../lib/dates'
import { hasGiveback, metrics, money } from '../lib/calc'
import { Button, Loading } from '../components/ui'

/** Printable one-page team memo, filled from the event record. */
export default function EventMemo() {
  const { id } = useParams<{ id: string }>()
  const { data } = useLoad(async () => {
    const ev = must(await supabase.from('events').select('*').eq('id', id!).single()) as EventRec
    const org = ev.organization_id ? (must(await supabase.from('organizations').select('*').eq('id', ev.organization_id).single()) as Organization) : null
    const partners = must(await supabase.from('event_partners').select('*, organizations(name)').eq('event_id', id!)) as (EventPartner & { organizations: { name: string } })[]
    const tasks = must(await supabase.from('tasks').select('*').eq('event_id', id!).eq('done', false).order('due_date')) as Task[]
    return { ev, org, partners, tasks }
  }, [id])
  if (!data) return <Loading />
  const { ev, org, partners, tasks } = data
  const m = metrics(ev)
  const rows: [string, string | number | null | undefined][] = [
    ['Date', ev.start_at ? `${fmtDate(ev.start_at, 'EEEE, MMMM d, yyyy')}, ${fmtTime(ev.start_at)}${ev.end_at ? ` – ${fmtTime(ev.end_at)}` : ''}` : 'TBD'],
    ['Type', ev.event_types.join(', ')],
    ['Partner', [org?.name, ...partners.map((p) => p.organizations?.name)].filter(Boolean).join(', ')],
    ['Host / contact', [ev.host_name, ev.host_phone].filter(Boolean).join(' · ')],
    ['Location', [ev.location_kind, ev.venue_name, ev.venue_address].filter(Boolean).join(' · ')],
    ['Private / after hours', [ev.is_private && 'Private', ev.after_hours && 'After hours'].filter(Boolean).join(', ') || null],
    ['Purpose', ev.purpose],
    ['Occasion', ev.occasion],
    ['Expected guests', ev.est_guests ?? ev.expected_attendance ?? ev.rsvp_count],
    ['Sales goal', ev.sales_goal != null ? money(ev.sales_goal) : null],
    ['Giveback', hasGiveback(ev) ? `${m.pct}% of qualifying purchases${ev.giveback_code ? ` · code ${ev.giveback_code}` : ''}` : null],
    ['Online code valid', ev.giveback_valid_from ? `${fmtShort(ev.giveback_valid_from)} – ${fmtShort(ev.giveback_valid_to)}` : null],
    ['Promotions / discounts', ev.promotions],
    ['Gifting / GWP', ev.gifting],
    ['Raffle', ev.raffle_prizes],
    ['Staffing', ev.staffing],
    ['Stylist', ev.assigned_stylist],
    ['Refreshments', ev.refreshments],
    ['Vendors', ev.vendors],
    ['Setup / breakdown', [ev.setup_time, ev.breakdown_time].filter(Boolean).join(' / ') || null],
    ['Day-of contact', ev.day_of_contact],
    ['Parking & unloading', ev.parking_notes],
    ['Merchandise', ev.merchandise_notes],
    ['Special requests', ev.special_requests],
    ['Notes', ev.notes],
  ]
  return (
    <div className="mx-auto max-w-2xl bg-white p-8 text-[13px] leading-relaxed print:p-0">
      <div className="no-print mb-6 flex justify-between">
        <Link to={`/events/${ev.id}`} className="text-sm text-stone-500 hover:underline">
          ← Back
        </Link>
        <Button variant="primary" onClick={() => window.print()}>
          Print / save PDF
        </Button>
      </div>
      <div className="text-xs uppercase tracking-widest text-stone-500">Team event memo</div>
      <h1 className="mb-4 font-serif text-3xl">{ev.title}</h1>
      <table className="w-full border-collapse">
        <tbody>
          {rows
            .filter(([, v]) => v != null && v !== '')
            .map(([k, v]) => (
              <tr key={k} className="border-b border-stone-200 align-top">
                <th className="w-44 py-1.5 pr-4 text-left font-medium text-stone-600">{k}</th>
                <td className="whitespace-pre-wrap py-1.5">{String(v)}</td>
              </tr>
            ))}
        </tbody>
      </table>
      {ev.description && (
        <>
          <h2 className="mt-5 font-semibold">About the event</h2>
          <p className="whitespace-pre-wrap">{ev.description}</p>
        </>
      )}
      {tasks.length > 0 && (
        <>
          <h2 className="mt-5 font-semibold">Still to do</h2>
          <ul className="list-disc pl-5">
            {tasks.map((t) => (
              <li key={t.id}>
                {t.title}
                {t.due_date && ` (${fmtShort(t.due_date)})`}
                {t.assignee && ` · ${t.assignee}`}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
