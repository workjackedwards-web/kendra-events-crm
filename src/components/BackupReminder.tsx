import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { backupDue, lastBackup, runBackup } from '../lib/backup'
import { today } from '../lib/dates'
import { Button } from './ui'

const SNOOZE = 'backup_snooze_until'

/** Banner shown from the last day of each month until a backup is downloaded. */
export default function BackupReminder() {
  const [due, setDue] = useState<Date | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function check() {
    const { last, createdAt } = await lastBackup()
    const d = backupDue(last, createdAt)
    const snoozed = (localStorage.getItem(SNOOZE) ?? '') > today()
    setDue(d && !snoozed ? d : null)
  }
  useEffect(() => {
    check()
    const h = () => check()
    window.addEventListener('backup-done', h)
    document.addEventListener('visibilitychange', h)
    return () => {
      window.removeEventListener('backup-done', h)
      document.removeEventListener('visibilitychange', h)
    }
  }, [])

  if (!due) return null
  return (
    <div className="no-print mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <span className="text-xl">⤓</span>
      <div className="min-w-0 flex-1">
        <b>Monthly backup due</b> ({format(due, 'MMMM')}). Download a copy of everything and save it to iCloud Drive or OneDrive. Takes a few seconds.
        {err && <div className="text-red-700">{err}</div>}
      </div>
      <Button
        variant="primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setErr(null)
          try {
            await runBackup()
          } catch (e) {
            setErr((e as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? 'Preparing…' : 'Download backup'}
      </Button>
      <Button
        variant="ghost"
        onClick={() => {
          const t = new Date()
          t.setDate(t.getDate() + 1)
          localStorage.setItem(SNOOZE, format(t, 'yyyy-MM-dd'))
          setDue(null)
        }}
      >
        Tomorrow
      </Button>
    </div>
  )
}
