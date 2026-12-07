// Push notifications (task 026). Loaded into the generated service worker
// with workbox importScripts (see vite.config.ts).

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'PetTrack', {
      body: data.body || '',
      tag: data.tag,
      icon: '/pwa-192x192.png',
      data: { url: typeof data.url === 'string' ? data.url : '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  let url = new URL(event.notification.data?.url || '/', self.location.origin)
  // Only ever open pages of this app.
  if (url.origin !== self.location.origin)
    url = new URL('/', self.location.origin)

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const open = windows.find(
        (w) => new URL(w.url).origin === self.location.origin,
      )
      if (open) {
        await open.focus()
        if ('navigate' in open) await open.navigate(url.href)
        return
      }
      await self.clients.openWindow(url.href)
    })(),
  )
})
