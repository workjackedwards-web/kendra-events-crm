import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Button, ErrorNote, Field, Input } from '../components/ui'

const ALLOW_SIGNUP = import.meta.env.VITE_ALLOW_SIGNUP === 'true'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (res.error) setError(res.error.message)
    else if (mode === 'up' && !res.data.session) setMsg('Check your email to confirm your account, then sign in.')
  }

  async function reset() {
    if (!email) return setError('Enter your email first.')
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname })
    if (error) setError(error.message)
    else setMsg('Password reset email sent.')
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h1 className="font-serif text-2xl">Events &amp; Partnerships</h1>
        <p className="mb-5 text-sm text-stone-500">{mode === 'in' ? 'Sign in to continue' : 'Create your account'}</p>
        <ErrorNote error={error} />
        {msg && <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</div>}
        <div className="space-y-3">
          <Field label="Email">
            <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password">
            <Input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button variant="primary" className="w-full" disabled={busy}>
            {mode === 'in' ? 'Sign in' : 'Create account'}
          </Button>
        </div>
        <div className="mt-4 flex justify-between text-xs text-stone-500">
          <button type="button" onClick={reset} className="hover:underline">
            Forgot password?
          </button>
          {ALLOW_SIGNUP && (
            <button type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')} className="hover:underline">
              {mode === 'in' ? 'Create an account' : 'I have an account'}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
