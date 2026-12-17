import { useMemo, useState } from 'react'
import { addDays } from 'date-fns'
import ImportButton from '../components/ImportDialog'
import { TaskEditor, TaskListView } from '../components/TaskList'
import { Button, Card, Input, Loading, PageHeader, Select } from '../components/ui'
import { all, useLoad } from '../lib/data'
import type { EventRec, Task } from '../lib/types'
import { PRIORITIES } from '../lib/constants'
import { today, ymd } from '../lib/dates'
import { downloadCsv } from '../lib/csv'

export default function Tasks() {
  const { data, reload } = useLoad(async () => ({
    tasks: await all<Task>('tasks', 'due_date', true),
    events: await all<EventRec>('events', 'start_at', true),
  }))
  const [view, setView] = useState('open')
  const [eventId, setEventId] = useState('')
  const [prio, setPrio] = useState('')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Partial<Task> | null>(null)

  const groups = useMemo(() => {
    if (!data) return []
    const t = today()
    const week = ymd(addDays(new Date(), 7))
    let list = data.tasks.filter((x) => (view === 'done' ? x.done : !x.done))
    if (eventId === 'standalone') list = list.filter((x) => !x.event_id)
    else if (eventId) list = list.filter((x) => x.event_id === eventId)
    if (prio) list = list.filter((x) => x.priority === prio)
    if (q) list = list.filter((x) => `${x.title} ${x.notes ?? ''} ${x.assignee ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    const pr = (p: string) => PRIORITIES.indexOf(p)
    list.sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || pr(a.priority) - pr(b.priority))
    if (view === 'done') return [{ label: 'Completed', tasks: list.reverse() }]
    return [
      { label: 'Overdue', tasks: list.filter((x) => x.due_date && x.due_date < t) },
      { label: 'Today', tasks: list.filter((x) => x.due_date === t) },
      { label: 'Next 7 days', tasks: list.filter((x) => x.due_date && x.due_date > t && x.due_date <= week) },
      { label: 'Later', tasks: list.filter((x) => x.due_date && x.due_date > week) },
      { label: 'No due date', tasks: list.filter((x) => !x.due_date) },
    ].filter((g) => g.tasks.length)
  }, [data, view, eventId, prio, q])

  if (!data) return <Loading />
  const evById = new Map(data.events.map((e) => [e.id, e]))
  return (
    <div>
      <PageHeader
        title="Tasks"
        actions={
          <>
            <Button
              onClick={() =>
                downloadCsv(
                  'tasks',
                  data.tasks.map((t) => ({ task: t.title, event: evById.get(t.event_id ?? '')?.title ?? '', due: t.due_date, priority: t.priority, assignee: t.assignee, done: t.done, notes: t.notes })),
                )
              }
            >
              Export CSV
            </Button>
            <ImportButton target="tasks" onDone={reload} />
            <Button variant="primary" onClick={() => setEditing({})}>
              + Task
            </Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Select options={[{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }]} value={view} onChange={(e) => setView(e.target.value)} />
        <Select
          placeholder="All events"
          options={[{ value: 'standalone', label: 'Standalone tasks' }, ...data.events.map((e) => ({ value: e.id, label: e.title }))]}
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
        />
        <Select placeholder="Any priority" options={PRIORITIES} value={prio} onChange={(e) => setPrio(e.target.value)} />
        <Input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="space-y-4">
        {groups.length === 0 && (
          <Card>
            <p className="py-6 text-center text-sm text-stone-400">Nothing to do here.</p>
          </Card>
        )}
        {groups.map((g) => (
          <Card key={g.label} title={`${g.label} (${g.tasks.length})`}>
            <TaskListView tasks={g.tasks} events={data.events} onChanged={reload} />
          </Card>
        ))}
      </div>
      <TaskEditor task={editing} events={data.events} onClose={() => setEditing(null)} onSaved={reload} />
    </div>
  )
}
