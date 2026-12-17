// Minimal offline shell: cache the app files, always fetch data live.
const CACHE = 'events-shell-v2'
const ROOT = new URL('./', self.location).pathname
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([ROOT, ROOT + 'manifest.webmanifest'])))
  self.skipWaiting()
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))))
  self.clients.claim()
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  // Network first, fall back to cache (keeps the app loading on weak store/venue signal)
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(e.request.mode === 'navigate' ? ROOT : e.request, copy))
        return res
      })
      .catch(() => caches.match(e.request.mode === 'navigate' ? ROOT : e.request)),
  )
})

// Morning summary from the server
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data && e.data.text() } }
  e.waitUntil(
    self.registration.showNotification(d.title || 'Events & Partnerships', {
      body: d.body || '',
      tag: d.tag,
      icon: ROOT + 'icon-192.png',
      badge: ROOT + 'icon-192.png',
      data: { url: d.url || ROOT },
    }),
  )
})

// Tapping it opens the app on the right page
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = (e.notification.data && e.notification.data.url) || ROOT
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).pathname.startsWith(ROOT) && 'focus' in c) {
          c.navigate(url).catch(() => {})
          return c.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
