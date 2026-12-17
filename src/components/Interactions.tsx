import { useState } from 'react'
import type { Interaction } from '../lib/types'
import { INTERACTION_KINDS } from '../lib/constants'
import { fmtDate, today } from '../lib/dates'
import { all, useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import { Button, Empty, Input, Select, Textarea } from './ui'

/** Communication history for an org, lead or event. Logging also bumps "last contacted". */
export default function Interactions({ filter, touch }: { filter: { organization_id?: string; lead_id?: string; event_id?: string }; touch?: () => void }) {
  const key = Object.entries(filter).find(([, v]) => v)!
  const { data, reload } = useLoad(async () => {
    const r = must(await supabase.from('interactions').select('*').eq(key[0], key[1]).order('occurred_on', { ascending: false })) as Interaction[]
    return r
  }, [key[0], key[1]])
  const [kind, setKind] = useState('Email')
  const [date, setDate] = useState(today())
  const [summary, setSummary] = useState('')

  async function add() {
    if (!summary.trim()) return
    must(await supabase.from('interactions').insert({ ...filter, kind, occurred_on: date, summary }))
    if (filter.organization_id) await supabase.from('organizations').update({ last_contacted: date }).eq('id', filter.organization_id).lt('last_contacted', date)
    if (filter.organization_id) await supabase.from('organizations').update({ last_contacted: date }).eq('id', filter.organization_id).is('last_contacted', null)
    if (filter.lead_id) await supabase.from('leads').update({ last_contacted: date }).eq('id', filter.lead_id)
    setSummary('')
    reload()
    touch?.()
  }
  async function remove(id: string) {
    if (!confirm('Delete this entry?')) return
    must(await supabase.from('interactions').delete().eq('id', id))
    reload()
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-lg bg-stone-50 p-3">
        <div className="grid grid-cols-2 gap-2">
          <Select options={INTERACTION_KINDS} value={kind} onChange={(e) => setKind(e.target.value)} />
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Textarea rows={2} placeholder="What happened? e.g. Sent outreach email, they asked for spring dates" value={summary} onChange={(e) => setSummary(e.target.value)} />
        <Button size="sm" variant="primary" onClick={add}>
          Log
        </Button>
      </div>
      {!data?.length ? (
        <Empty>No communication logged yet.</Empty>
      ) : (
        <ul className="space-y-2">
          {data.map((i) => (
            <li key={i.id} className="group rounded-lg border border-stone-100 p-2.5 text-sm">
              <div className="flex justify-between text-xs text-stone-500">
                <span>
                  <b className="font-medium text-stone-700">{i.kind}</b> · {fmtDate(i.occurred_on, 'MMM d, yyyy')}
                </span>
                <button className="opacity-0 group-hover:opacity-100" onClick={() => remove(i.id)}>
                  ✕
                </button>
              </div>
              <p className="mt-1 whitespace-pre-wrap">{i.summary}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export async function recentInteractions(): Promise<Interaction[]> {
  return all<Interaction>('interactions', 'occurred_on', false)
}
