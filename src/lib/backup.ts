import { endOfMonth, isSameDay, subMonths } from 'date-fns'
import { must, supabase } from './supabase'
import { download } from './csv'
import { ymd } from './dates'

export const BACKUP_TABLES = ['organizations', 'event_series', 'leads', 'events', 'event_partners', 'tasks', 'task_templates', 'donations', 'interactions', 'calendar_items', 'goals', 'documents', 'templates']

/** Download everything as JSON and remember the date on her account (shared by phone and laptop). */
export async function runBackup() {
  const out: Record<string, unknown[]> = {}
  for (const t of BACKUP_TABLES) out[t] = must(await supabase.from(t).select('*').limit(100000)) as unknown[]
  download(`events-backup-${ymd(new Date())}.json`, JSON.stringify({ version: 1, exported_at: new Date().toISOString(), data: out }, null, 2), 'application/json')
  const now = new Date().toISOString()
  localStorage.setItem('last_backup', now)
  await supabase.auth.updateUser({ data: { last_backup: now } })
  window.dispatchEvent(new Event('backup-done'))
}

export async function lastBackup(): Promise<{ last: string | null; createdAt: string | null }> {
  const { data } = await supabase.auth.getUser()
  const meta = data.user?.user_metadata?.last_backup as string | undefined
  const local = localStorage.getItem('last_backup')
  const last = [meta, local].filter(Boolean).sort().pop() ?? null
  return { last, createdAt: data.user?.created_at ?? null }
}

/**
 * The backup is due from the last day of each month until one is made.
 * Returns the month-end it's due for, or null if up to date.
 */
export function backupDue(last: string | null, createdAt: string | null, now = new Date()): Date | null {
  const monthEnd = isSameDay(now, endOfMonth(now)) ? endOfMonth(now) : endOfMonth(subMonths(now, 1))
  const dueDay = ymd(monthEnd)
  if (createdAt && ymd(new Date(createdAt)) > dueDay) return null // account newer than that month-end
  if (last && ymd(new Date(last)) >= dueDay) return null
  return monthEnd
}
