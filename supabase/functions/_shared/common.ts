import { createClient } from 'npm:@supabase/supabase-js@2'

export const TZ = 'America/New_York'
export const APP_URL = Deno.env.get('APP_URL') ?? 'https://workjackedwards-web.github.io/kendra-events-crm/'

function serverKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (legacy) return legacy
  // Newer projects expose secret keys as JSON: {"default": "sb_secret_..."}
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')
  return keys.default ?? Object.values(keys)[0]
}

/** Server client: bypasses row level security, so every query below filters by owner_id itself. */
export const admin = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
})

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

/** Local wall-clock parts in Charleston for an instant. */
export function localParts(d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  )
  return { ymd: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second) }
}

export function addDays(ymd: string, n: number) {
  const d = new Date(ymd + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Charleston local date + time → the UTC instant. */
export function localToUtc(ymd: string, time = '00:00') {
  const [h, m] = time.split(':').map(Number)
  const guess = new Date(`${ymd}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`)
  for (let i = 0; i < 2; i++) {
    const lp = localParts(guess)
    const shown = Date.UTC(+lp.ymd.slice(0, 4), +lp.ymd.slice(5, 7) - 1, +lp.ymd.slice(8, 10), lp.hour, lp.minute)
    const want = Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10), h, m)
    guess.setTime(guess.getTime() + (want - shown))
  }
  return guess
}
