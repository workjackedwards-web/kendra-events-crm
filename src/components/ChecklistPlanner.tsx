import { useEffect, useMemo, useState } from 'react'
import type { TaskTemplate } from '../lib/types'
import { CHECKLIST_TAGS } from '../lib/constants'
import { planChecklist } from '../lib/data'
import { addDaysYmd, fmtShort, localDay } from '../lib/dates'
import { Chips } from './ui'

/** Preview the auto-generated checklist and let the user drop items before creating. */
export default function ChecklistPlanner({
  templates,
  types,
  startAt,
  onChange,
}: {
  templates: TaskTemplate[]
  types: string[]
  startAt: string | null | undefined
  onChange: (rows: TaskTemplate[]) => void
}) {
  const [tags, setTags] = useState<string[]>(Object.keys(CHECKLIST_TAGS))
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const rows = useMemo(() => planChecklist(templates, types, tags), [templates, types, tags])
  const chosen = useMemo(() => rows.filter((r) => !skipped.has(r.id)), [rows, skipped])
  useEffect(() => onChange(chosen), [chosen]) // eslint-disable-line react-hooks/exhaustive-deps
  const day = localDay(startAt ?? null)
  const labels = Object.values(CHECKLIST_TAGS)
  const tagByLabel = Object.fromEntries(Object.entries(CHECKLIST_TAGS).map(([k, v]) => [v, k]))

  if (!types.length) return <p className="text-sm text-stone-500">Pick at least one event type to generate a checklist.</p>
  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1 text-xs font-medium uppercase tracking-wide text-stone-500">This event includes</div>
        <Chips options={labels} value={tags.map((t) => CHECKLIST_TAGS[t])} onChange={(v) => setTags(v.map((l) => tagByLabel[l]))} />
      </div>
      <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={!skipped.has(r.id)}
              onChange={() => {
                const s = new Set(skipped)
                if (s.has(r.id)) s.delete(r.id)
                else s.add(r.id)
                setSkipped(s)
              }}
            />
            <span className={skipped.has(r.id) ? 'flex-1 text-stone-400 line-through' : 'flex-1'}>{r.title}</span>
            <span className="text-xs text-stone-400">
              {day ? fmtShort(addDaysYmd(day, r.offset_days)) : r.offset_days === 0 ? 'day of' : `${r.offset_days > 0 ? '+' : ''}${r.offset_days}d`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-stone-500">{chosen.length} tasks will be created. You can add, edit or reschedule them afterwards.</p>
    </div>
  )
}
