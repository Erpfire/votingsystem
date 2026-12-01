self.addEventListener('push', (event) => {
  if (!event.data) return
  const notice = event.data.json()
  event.waitUntil(self.registration.showNotification(notice.title, {
    body: notice.body,
    tag: 'voting-desk-daily',
    icon: '/app-icons/desk-192.png',
    data: { path: notice.path },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = event.notification.data?.path
  const target = new URL(/^\/[a-z0-9-]+#today-polls$/.test(path ?? '') ? path : '/', self.location.origin)
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const active = tabs.find((tab) => new URL(tab.url).origin === target.origin)
    if (active) {
      const navigated = await active.navigate(target.href)
      if (navigated) return navigated.focus()
    }
    return self.clients.openWindow(target.href)
  })())
})
