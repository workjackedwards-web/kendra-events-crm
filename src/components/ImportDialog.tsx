import { useMemo, useState } from 'react'
import readXlsxFile from 'read-excel-file/browser'
import { Button, ErrorNote, Modal, Select } from './ui'
import { TARGETS, autoMap, formatHint, norm, parseCsv, parseValue, type ImportTarget } from '../lib/importers'
import { all, createTasksFromTemplates, planChecklist } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import { download, toCsv } from '../lib/csv'
import type { EventRec, Organization, TaskTemplate } from '../lib/types'
import { today } from '../lib/dates'

type Sheet = { name: string; rows: unknown[][] }

const cellText = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? '' : String(v))

/** Import rows from an Excel (.xlsx) or CSV file into one of the lists. */
export default function ImportButton({ target, onDone }: { target: keyof typeof TARGETS; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Import Excel</Button>
      {open && (
        <ImportDialog
          spec={TARGETS[target]}
          onClose={() => setOpen(false)}
          onDone={() => {
            onDone()
          }}
        />
      )}
    </>
  )
}

function ImportDialog({ spec, onClose, onDone }: { spec: ImportTarget; onClose: () => void; onDone: () => void }) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null)
  const [sheetIdx, setSheetIdx] = useState(0)
  const [headerRow, setHeaderRow] = useState(0)
  const [mapping, setMapping] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [makeChecklists, setMakeChecklists] = useState(true)
  const [skipExisting, setSkipExisting] = useState(true)
  const [fileName, setFileName] = useState('')
  const [batch, setBatch] = useState('')

  const sheet = sheets?.[sheetIdx]
  const headers = useMemo(() => (sheet?.rows[headerRow] ?? []).map(cellText), [sheet, headerRow])
  const body = useMemo(() => (sheet?.rows.slice(headerRow + 1) ?? []).filter((r) => r.some((c) => c != null && String(c).trim() !== '')), [sheet, headerRow])

  function applySheet(list: Sheet[], idx: number) {
    const rows = list[idx]?.rows ?? []
    // header = first row with at least two non-empty cells
    const h = Math.max(0, rows.findIndex((r) => r.filter((c) => c != null && String(c).trim() !== '').length >= 2))
    setSheetIdx(idx)
    setHeaderRow(h)
    setMapping(autoMap((rows[h] ?? []).map(cellText), spec.fields))
  }

  async function onFile(file: File) {
    setError(null)
    setResult(null)
    setFileName(file.name)
    try {
      let list: Sheet[]
      if (/\.(csv|txt|tsv)$/i.test(file.name)) list = [{ name: file.name, rows: parseCsv(await file.text()) }]
      else if (/\.xlsx$/i.test(file.name)) list = (await readXlsxFile(file)).map((s) => ({ name: s.sheet, rows: s.data as unknown[][] }))
      else throw new Error('Please choose an .xlsx or .csv file. (Older .xls files: open in Excel and Save As .xlsx first.)')
      list = list.filter((s) => s.rows.length)
      if (!list.length) throw new Error('That file looks empty.')
      setSheets(list)
      // pick the tab named after this list (e.g. "Partners") if the workbook has one
      const want = norm(spec.noun.split(' ')[0])
      const idx = list.findIndex((s) => norm(s.name).includes(want))
      applySheet(list, Math.max(0, idx))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // Build rows from the mapping
  const parsed = useMemo(() => {
    const fields = new Map(spec.fields.map((f) => [f.key, f]))
    return body.map((r) => {
      const o: Record<string, unknown> = {}
      mapping.forEach((key, i) => {
        if (!key) return
        const f = fields.get(key)!
        const v = parseValue(f, r[i])
        if (v == null || (Array.isArray(v) && !v.length)) return
        if (Array.isArray(v) && Array.isArray(o[key])) o[key] = [...new Set([...(o[key] as string[]), ...v])]
        else if (o[key] == null) o[key] = v
      })
      if (spec.table === 'leads' && !o.name && (o.first_name || o.last_name)) o.name = [o.first_name, o.last_name].filter(Boolean).join(' ')
      return o
    })
  }, [body, mapping, spec])

  const required = spec.fields.filter((f) => f.required)
  const valid = parsed.filter((o) => required.every((f) => o[f.key] != null && o[f.key] !== ''))
  const missingRequired = required.filter((f) => !mapping.includes(f.key) && !(spec.table === 'leads' && f.key === 'name' && (mapping.includes('first_name') || mapping.includes('last_name'))))

  async function run() {
    setBusy(true)
    setError(null)
    try {
      let rows = valid.map((o) => ({ ...o }))
      let skipped = parsed.length - valid.length
      let orgs: Organization[] = []
      let events: EventRec[] = []
      if (spec.table === 'events' || spec.table === 'organizations') orgs = await all<Organization>('organizations', 'name', true)
      if (spec.table === 'tasks') events = await all<EventRec>('events', 'start_at', true)
      const orgByName = new Map(orgs.map((o) => [norm(o.name), o.id]))

      if (spec.table === 'organizations' && skipExisting) {
        const before = rows.length
        const seen = new Set(orgByName.keys())
        rows = rows.filter((r) => {
          const k = norm(r.name)
          if (seen.has(k)) return false
          seen.add(k)
          return true
        })
        skipped += before - rows.length
      }
      if (spec.table === 'leads')
        rows = rows.map(({ first_name, last_name, ...r }) => {
          void first_name
          void last_name
          return { status: 'New', ...(batch && !r.batch ? { batch } : {}), ...r, event_types: r.event_types ?? ['Color Bar Party'] }
        })
      if (spec.table === 'events')
        rows = rows.map(({ start_date, start_time, end_time, partner, ...r }) => {
          const at = (tm: unknown) => (start_date ? new Date(`${start_date}T${(tm as string) ?? '12:00'}`).toISOString() : null)
          const extra: Record<string, unknown> = {}
          const orgId = partner ? orgByName.get(norm(partner)) : undefined
          if (orgId) extra.organization_id = orgId
          else if (partner) extra.notes = [r.notes, `Partner: ${partner}`].filter(Boolean).join('\n')
          return { status: 'Confirmed', event_types: [], ...r, ...extra, start_at: at(start_time), end_at: end_time ? at(end_time) : null }
        })
      if (spec.table === 'tasks') {
        const evByTitle = new Map(events.map((e) => [norm(e.title), e.id]))
        rows = rows.map(({ event, done, ...r }) => {
          const id = event ? evByTitle.get(norm(event)) : undefined
          return { ...r, event_id: id ?? null, done: !!done, done_at: done ? new Date().toISOString() : null, notes: id || !event ? r.notes : [r.notes, `Event: ${event}`].filter(Boolean).join('\n') }
        })
      }
      if (spec.table === 'donations') rows = rows.map((r) => ({ status: 'New', ...r }))

      const inserted: { id: string; start_at?: string | null; event_types?: string[] }[] = []
      for (let i = 0; i < rows.length; i += 200) {
        const res = must(await supabase.from(spec.table).insert(rows.slice(i, i + 200)).select(spec.table === 'events' ? 'id,start_at,event_types' : 'id')) as unknown as typeof inserted
        inserted.push(...res)
      }

      let checklists = 0
      if (spec.table === 'events' && makeChecklists) {
        const templates = await all<TaskTemplate>('task_templates', 'sort', true)
        for (const e of inserted) {
          if (!e.start_at || e.start_at.slice(0, 10) < today() || !e.event_types?.length) continue
          await createTasksFromTemplates(e.id, e.start_at, planChecklist(templates, e.event_types, ['flyer', 'rsvp', 'raffle', 'vendor', 'gwp', 'approval']))
          checklists++
        }
      }
      setResult(
        `Imported ${inserted.length} ${spec.noun}.` +
          (skipped ? ` Skipped ${skipped} (blank${spec.table === 'organizations' && skipExisting ? ', duplicate or already in Partners' : ''}).` : '') +
          (checklists ? ` Created checklists for ${checklists} upcoming events.` : ''),
      )
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function blankTemplate() {
    const cols = spec.fields.filter((f) => !(spec.table === 'leads' && f.key === 'name')).map((f) => f.label)
    download(`${spec.noun.replace(/\s/g, '-')}-import-template.csv`, toCsv([], cols))
  }

  const fieldOpts = [{ value: '', label: '— skip this column —' }, ...spec.fields.map((f) => ({ value: f.key, label: f.label + (f.required ? ' *' : '') }))]

  return (
    <Modal open onClose={onClose} title={`Import ${spec.noun} from Excel`} wide>
      <ErrorNote error={error} />
      {result ? (
        <div className="space-y-4">
          <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{result}</div>
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg bg-stone-50 p-3 text-sm">
            <label className="block">
              <span className="font-medium">Choose an .xlsx or .csv file</span>
              <input type="file" accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="mt-1 block text-sm" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            </label>
            <p className="mt-2 text-xs text-stone-500">
              Any column layout works: you'll match the columns below. The first row with headings is used as the header.{' '}
              <a className="font-medium text-amber-800 underline" href={`${import.meta.env.BASE_URL}import-templates.xlsx`} download>
                Download the Excel template
              </a>{' '}
              (a tab for every list, examples and a column guide) or a{' '}
              <button type="button" className="underline" onClick={blankTemplate}>
                blank CSV for {spec.noun}
              </button>
              .
            </p>
          </div>

          <details className="rounded-lg border border-stone-200 p-3 text-sm">
            <summary className="cursor-pointer font-medium">How to format the spreadsheet</summary>
            <ul className="mt-2 space-y-0.5 text-xs text-stone-600">
              <li>• One row per {spec.noun.replace(/s$/, '')}, with column headings in the first row. Column order and extra columns don't matter.</li>
              <li>• Only columns marked * are required. Blank cells are fine.</li>
              <li>• Excel dates, 3/14/2027, 2027-03-14 and Mar 14 2027 all work as dates. $1,200 and 20% work as numbers.</li>
            </ul>
            <table className="mt-2 w-full text-xs">
              <tbody className="divide-y divide-stone-100">
                {spec.fields
                  .filter((f) => !(spec.table === 'leads' && f.key === 'name'))
                  .map((f) => (
                    <tr key={f.key}>
                      <td className="py-1 pr-3 align-top font-medium whitespace-nowrap">
                        {f.label}
                        {f.required ? ' *' : ''}
                      </td>
                      <td className="py-1 text-stone-600">{formatHint(f)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>

          {sheets && sheet && (
            <>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-stone-500">{fileName}</span>
                {sheets.length > 1 && (
                  <Select className="!w-auto" options={sheets.map((s, i) => ({ value: String(i), label: `Sheet: ${s.name}` }))} value={String(sheetIdx)} onChange={(e) => applySheet(sheets, Number(e.target.value))} />
                )}
                <span className="text-stone-500">
                  {body.length} rows · {valid.length} ready
                </span>
              </div>
              {missingRequired.length > 0 && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  Pick which column is <b>{missingRequired.map((f) => f.label).join(', ')}</b>. Rows without it are skipped.
                </div>
              )}
              <div className="-mx-5 overflow-x-auto px-5">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-stone-500">
                      <th className="pb-2 pr-3 font-medium">Your column</th>
                      <th className="pb-2 pr-3 font-medium">Goes into</th>
                      <th className="pb-2 font-medium">Example</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {headers.map((h, i) => (
                      <tr key={i}>
                        <td className="py-1.5 pr-3 font-medium">{h || <span className="text-stone-400">(column {i + 1})</span>}</td>
                        <td className="py-1.5 pr-3">
                          <Select
                            className="!py-1 text-xs"
                            options={fieldOpts}
                            value={mapping[i] ?? ''}
                            onChange={(e) => {
                              const m = [...mapping]
                              m[i] = e.target.value
                              setMapping(m)
                            }}
                          />
                        </td>
                        <td className="max-w-[16rem] truncate py-1.5 text-xs text-stone-500">{cellText(body.find((r) => r[i] != null && r[i] !== '')?.[i])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {valid.length > 0 && (
                <div className="rounded-lg border border-stone-200 p-3 text-xs">
                  <div className="mb-1 font-medium text-stone-600">First row will be saved as:</div>
                  {Object.entries(valid[0])
                    .filter(([k]) => !['first_name', 'last_name'].includes(k))
                    .map(([k, v]) => (
                      <div key={k}>
                        <span className="text-stone-500">{spec.fields.find((f) => f.key === k)?.label}:</span> {Array.isArray(v) ? v.join(', ') : String(v)}
                      </div>
                    ))}
                </div>
              )}
              {spec.table === 'events' && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={makeChecklists} onChange={(e) => setMakeChecklists(e.target.checked)} /> Create checklists for upcoming events (past events are imported as history, without tasks)
                </label>
              )}
              {spec.table === 'leads' && !mapping.includes('batch') && (
                <label className="flex flex-wrap items-center gap-2 text-sm">
                  Batch name for these leads (optional):
                  <input className="rounded-lg border border-stone-300 px-2 py-1 text-sm" placeholder="e.g. Dec raffle winners" value={batch} onChange={(e) => setBatch(e.target.value)} />
                </label>
              )}
              {spec.table === 'organizations' && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={skipExisting} onChange={(e) => setSkipExisting(e.target.checked)} /> Skip names already in Partners
                </label>
              )}
              {spec.table === 'events' && mapping.includes('partner') && <p className="text-xs text-stone-500">Partner names are matched to your Partners list. Unmatched names are kept in the event's notes; import Partners first to link them.</p>}
              <div className="flex justify-end gap-2">
                <Button onClick={onClose}>Cancel</Button>
                <Button variant="primary" disabled={busy || !valid.length} onClick={run}>
                  {busy ? 'Importing…' : `Import ${valid.length} ${spec.noun}`}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
