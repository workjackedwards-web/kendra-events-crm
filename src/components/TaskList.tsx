import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { EventRec, Task } from '../lib/types'
import { PRIORITIES } from '../lib/constants'
import { daysFromToday, fmtShort, localDay } from '../lib/dates'
import { must, supabase } from '../lib/supabase'
import { Button, Empty, ErrorNote, Field, Input, Modal, Select, Textarea, cx } from './ui'

const prioDot: Record<string, string> = { High: 'bg-red-500', Medium: 'bg-amber-400', Low: 'bg-stone-300' }

export function TaskRow({ t, event, onChanged, onEdit, showEvent = true }: { t: Task; event?: EventRec; onChanged: () => void; onEdit: (t: Task) => void; showEvent?: boolean }) {
  const d = daysFromToday(t.due_date)
  const overdue = !t.done && d != null && d < 0
  async function toggle() {
    must(await supabase.from('tasks').update({ done: !t.done, done_at: !t.done ? new Date().toISOString() : null }).eq('id', t.id))
    onChanged()
  }
  return (
    <li className="flex items-start gap-3 py-2">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-amber-600" checked={t.done} onChange={toggle} aria-label="Done" />
      <div role="button" tabIndex={0} className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => onEdit(t)} onKeyDown={(e) => e.key === 'Enter' && onEdit(t)}>
        <div className={cx('text-sm', t.done && 'text-stone-400 line-through')}>
          <span className={cx('mr-1.5 inline-block h-2 w-2 rounded-full align-middle', prioDot[t.priority])} />
          {t.title}
        </div>
        <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-stone-500">
          {t.due_date && <span className={cx(overdue && 'font-medium text-red-600')}>{overdue ? `Overdue · ${fmtShort(t.due_date)}` : fmtShort(t.due_date)}</span>}
          {showEvent && event && (
            <Link to={`/events/${event.id}`} onClick={(e) => e.stopPropagation()} className="max-w-full truncate text-amber-800 hover:underline">
              {event.title}
            </Link>
          )}
          {t.assignee && <span>👤 {t.assignee}</span>}
          {t.links && <span>🔗 link</span>}
          {t.notes && <span>📝</span>}
        </div>
      </div>
    </li>
  )
}

export function TaskListView({ tasks, events, onChanged, showEvent = true, empty = 'Nothing here.' }: { tasks: Task[]; events?: EventRec[]; onChanged: () => void; showEvent?: boolean; empty?: string }) {
  const [editing, setEditing] = useState<Partial<Task> | null>(null)
  const byId = new Map((events ?? []).map((e) => [e.id, e]))
  return (
    <>
      {tasks.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <ul className="divide-y divide-stone-100">
          {tasks.map((t) => (
            <TaskRow key={t.id} t={t} event={t.event_id ? byId.get(t.event_id) : undefined} onChanged={onChanged} onEdit={setEditing} showEvent={showEvent} />
          ))}
        </ul>
      )}
      <TaskEditor task={editing} events={events} onClose={() => setEditing(null)} onSaved={onChanged} />
    </>
  )
}

type EditorProps = { task: Partial<Task> | null; events?: EventRec[]; onClose: () => void; onSaved: () => void }

export function TaskEditor(props: EditorProps) {
  if (!props.task) return null
  return <TaskEditorInner key={props.task.id ?? 'new'} {...props} task={props.task} />
}

function TaskEditorInner({ task, events, onClose, onSaved }: EditorProps & { task: Partial<Task> }) {
  const [draft, setDraft] = useState<Partial<Task>>({ priority: 'Medium', ...task })
  const [error, setError] = useState<string | null>(null)

  const set = (k: keyof Task, v: unknown) => setDraft({ ...draft, [k]: v })
  const ev = draft.event_id ? events?.find((e) => e.id === draft.event_id) : undefined

  async function save() {
    if (!draft.title) return setError('Give the task a name.')
    const evDay = ev ? localDay(ev.start_at) : null
    // Keep the task tied to the event date if it has one, so it moves when the event moves.
    const offset = evDay && draft.due_date ? Math.round((new Date(draft.due_date).getTime() - new Date(evDay).getTime()) / 86400000) : null
    const row = {
      title: draft.title,
      event_id: draft.event_id || null,
      due_date: draft.due_date || null,
      offset_days: offset,
      priority: draft.priority ?? 'Medium',
      assignee: draft.assignee || null,
      notes: draft.notes || null,
      links: draft.links || null,
    }
    const res = draft.id ? await supabase.from('tasks').update(row).eq('id', draft.id) : await supabase.from('tasks').insert(row)
    if (res.error) return setError(res.error.message)
    onSaved()
    onClose()
  }
  async function remove() {
    if (!draft.id || !confirm('Delete this task?')) return
    must(await supabase.from('tasks').delete().eq('id', draft.id))
    onSaved()
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={draft.id ? 'Edit task' : 'New task'}>
      <ErrorNote error={error} />
      <div className="space-y-3">
        <Field label="Task">
          <Input autoFocus value={draft.title ?? ''} onChange={(e) => set('title', e.target.value)} />
        </Field>
        {events && (
          <Field label="Event">
            <Select
              placeholder="Standalone (no event)"
              options={events.map((e) => ({ value: e.id, label: `${e.title}${e.start_at ? ` · ${fmtShort(e.start_at)}` : ''}` }))}
              value={draft.event_id ?? ''}
              onChange={(e) => set('event_id', e.target.value || null)}
            />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Due">
            <Input type="date" value={draft.due_date ?? ''} onChange={(e) => set('due_date', e.target.value || null)} />
          </Field>
          <Field label="Priority">
            <Select options={PRIORITIES} value={draft.priority ?? 'Medium'} onChange={(e) => set('priority', e.target.value)} />
          </Field>
        </div>
        <Field label="Assigned to">
          <Input value={draft.assignee ?? ''} onChange={(e) => set('assignee', e.target.value)} placeholder="Me" />
        </Field>
        <Field label="Notes">
          <Textarea value={draft.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <Field label="Attachments / links">
          <Textarea rows={2} value={draft.links ?? ''} onChange={(e) => set('links', e.target.value)} placeholder="Paste Canva, Drive or RSVP links" />
        </Field>
        {draft.links && (
          <div className="space-y-1 text-xs">
            {draft.links.split(/\s+/).filter((l) => /^https?:\/\//.test(l)).map((l) => (
              <a key={l} href={l} target="_blank" rel="noreferrer" className="block truncate text-amber-800 underline">
                {l}
              </a>
            ))}
          </div>
        )}
        <div className="flex justify-between pt-2">
          {draft.id ? (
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
    </Modal>
  )
}
