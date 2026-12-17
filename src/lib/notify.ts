import { must, supabase } from './supabase'

const base = (import.meta.env.VITE_FUNCTIONS_URL as string | undefined) ?? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`
export const fnUrl = (name: string) => `${base}/${name}`

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function keyBytes(b64url: string) {
  const b64 = (b64url + '='.repeat((4 - (b64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}
const b64url = (buf: ArrayBuffer | null) => (buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '')

async function registration() {
  const reg = await navigator.serviceWorker.getRegistration()
  if (reg) return reg
  await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  return navigator.serviceWorker.ready
}

/** This device's current subscription, if notifications are on here. */
export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** Ask permission (must run from a tap), subscribe this device, and save it to her account. */
export async function enablePush() {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Notifications are blocked for this site. Turn them on in your phone or browser settings, then try again.' : 'Notifications were not allowed.')
  const res = await fetch(fnUrl('push'))
  if (!res.ok) throw new Error('The notification service is not set up yet.')
  const { publicKey } = await res.json()
  const reg = await registration()
  let sub = await reg.pushManager.getSubscription()
  // A subscription made with an old key can't receive messages: replace it.
  if (sub && b64url(sub.options.applicationServerKey) !== publicKey) {
    await sub.unsubscribe()
    sub = null
  }
  try {
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
  } catch (e) {
    throw new Error(`This browser couldn't sign up for notifications (${(e as Error).message}). Private/incognito windows can't get them; on iPhone, open the app from your Home Screen.`)
  }
  must(
    await supabase.from('push_subscriptions').upsert(
      { endpoint: sub.endpoint, p256dh: b64url(sub.getKey('p256dh')), auth: b64url(sub.getKey('auth')), device: deviceName() },
      { onConflict: 'endpoint' },
    ),
  )
  return sub
}

export async function disablePush() {
  const sub = await currentSubscription()
  if (!sub) return
  must(await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint))
  await sub.unsubscribe()
}

export async function sendTestPush(): Promise<{ sent: number; devices: number }> {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(fnUrl('push'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify({ action: 'test' }),
  })
  const out = await res.json()
  if (!res.ok) throw new Error(out.error ?? 'Test failed')
  return out
}

function deviceName() {
  const ua = navigator.userAgent
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Device'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : ''
  return [os, browser].filter(Boolean).join(' · ')
}
