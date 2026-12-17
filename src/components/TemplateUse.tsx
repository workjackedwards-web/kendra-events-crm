import { useState } from 'react'
import type { Template } from '../lib/types'
import { all, useLoad } from '../lib/data'
import { mergeVars, render, type MergeContext } from '../lib/merge'
import { Button, Select, Textarea } from './ui'

/** Pick a saved template and fill it from the record's data. */
export default function TemplateUse({ ctx, to }: { ctx: MergeContext; to?: string | null }) {
  const { data } = useLoad(() => all<Template>('templates', 'name', true))
  const [id, setId] = useState('')
  const [copied, setCopied] = useState(false)
  const t = data?.find((x) => x.id === id)
  const vars = mergeVars(ctx)
  const subject = t ? render(t.subject ?? '', vars) : ''
  const [body, setBody] = useState('')
  const [lastId, setLastId] = useState('')
  if (t && t.id !== lastId) {
    setLastId(t.id)
    setBody(render(t.body, vars))
  }

  async function copy() {
    await navigator.clipboard.writeText(subject ? `Subject: ${subject}\n\n${body}` : body)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const mailto = `mailto:${to ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  return (
    <div className="space-y-3">
      <Select placeholder="Choose a template…" options={(data ?? []).map((x) => ({ value: x.id, label: `${x.category}: ${x.name}` }))} value={id} onChange={(e) => setId(e.target.value)} />
      {t && (
        <>
          {subject && (
            <div className="text-sm">
              <span className="text-stone-500">Subject:</span> {subject}
            </div>
          )}
          <Textarea rows={12} value={body} onChange={(e) => setBody(e.target.value)} />
          {/\{\{\w+\}\}/.test(body) && <p className="text-xs text-amber-700">Some fields are still blank ({'{{…}}'}). Fill them on the event page or edit here.</p>}
          <div className="flex gap-2">
            <Button size="sm" onClick={copy}>
              {copied ? 'Copied ✓' : 'Copy'}
            </Button>
            <a href={mailto}>
              <Button size="sm" variant="primary">
                Open in email app
              </Button>
            </a>
          </div>
        </>
      )}
    </div>
  )
}
