import { useState } from 'react'
import type { DocumentRec } from '../lib/types'
import { DOC_KINDS } from '../lib/constants'
import { useLoad } from '../lib/data'
import { must, supabase } from '../lib/supabase'
import { Button, Empty, ErrorNote, Input, Select } from './ui'

export default function Documents({ filter }: { filter: { event_id?: string; organization_id?: string } }) {
  const key = Object.entries(filter).find(([, v]) => v)!
  const { data, reload } = useLoad(async () => must(await supabase.from('documents').select('*').eq(key[0], key[1]).order('created_at')) as DocumentRec[], [key[1]])
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState('Canva flyer')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function addLink() {
    if (!url) return setError('Paste a link or choose a file.')
    must(await supabase.from('documents').insert({ ...filter, title: title || url, kind, url }))
    setTitle('')
    setUrl('')
    setError(null)
    reload()
  }
  async function upload(file: File) {
    setBusy(true)
    setError(null)
    try {
      const { data: u } = await supabase.auth.getUser()
      const path = `${u.user!.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, '_')}`
      const up = await supabase.storage.from('documents').upload(path, file)
      if (up.error) throw new Error(up.error.message)
      must(await supabase.from('documents').insert({ ...filter, title: title || file.name, kind, storage_path: path }))
      setTitle('')
      reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function open(d: DocumentRec) {
    if (d.url) return window.open(d.url, '_blank')
    const { data: s, error } = await supabase.storage.from('documents').createSignedUrl(d.storage_path!, 300)
    if (error) return setError(error.message)
    window.open(s.signedUrl, '_blank')
  }
  async function remove(d: DocumentRec) {
    if (!confirm(`Remove "${d.title}"?`)) return
    if (d.storage_path) await supabase.storage.from('documents').remove([d.storage_path])
    must(await supabase.from('documents').delete().eq('id', d.id))
    reload()
  }

  return (
    <div className="space-y-3">
      <ErrorNote error={error} />
      {!data?.length ? (
        <Empty>No files or links yet.</Empty>
      ) : (
        <ul className="divide-y divide-stone-100">
          {data.map((d) => (
            <li key={d.id} className="flex items-center gap-2 py-2 text-sm">
              <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] text-stone-600">{d.kind}</span>
              <button className="min-w-0 flex-1 truncate text-left text-amber-800 hover:underline" onClick={() => open(d)}>
                {d.title}
              </button>
              <button className="text-stone-400 hover:text-red-600" onClick={() => remove(d)} aria-label="Remove">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2 rounded-lg bg-stone-50 p-3">
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select options={DOC_KINDS} value={kind} onChange={(e) => setKind(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <Input placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button size="sm" onClick={addLink}>
            Add link
          </Button>
        </div>
        <label className="block text-xs text-stone-600">
          or upload a file (photo, receipt, logo, PDF):{' '}
          <input type="file" disabled={busy} className="mt-1 block text-xs" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
      </div>
    </div>
  )
}
