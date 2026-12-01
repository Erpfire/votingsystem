'use client'

import { useEffect, useState } from 'react'
import { reminderCopy } from '@voting/i18n'

export function BrowserReminder({ locale, publicKey }: { locale: string; publicKey?: string }) {
  const copy = reminderCopy(locale)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [subscription, setSubscription] = useState<PushSubscription | null>(null)
  const [active, setActive] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const endpoint = '/api/v1/reminders'

  useEffect(() => {
    if (!publicKey) return
    if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setMessage(copy.unavailable)
      return
    }
    let stopped = false
    async function connect() {
      await navigator.serviceWorker.register('/push-worker.js')
      const [service, preferences] = await Promise.all([
        navigator.serviceWorker.ready,
        fetch(endpoint).then((response) => response.json()),
      ])
      const current = await service.pushManager.getSubscription()
      if (!stopped) {
        setSubscription(current)
        setRegistration(service)
        setActive(Boolean(preferences.active))
      }
    }
    void connect().catch(() => { if (!stopped) setMessage(copy.failed) })
    return () => { stopped = true }
  }, [publicKey, copy.failed, copy.unavailable])

  async function toggle() {
    if (!registration || !publicKey) return
    setBusy(true)
    setMessage('')
    try {
      if (active) {
        const response = await fetch(endpoint, { method: 'DELETE' })
        if (!response.ok) throw new Error()
        setActive(false)
        setMessage(copy.off)
        await subscription?.unsubscribe().catch(() => {})
        setSubscription(null)
      } else {
        const current = subscription ?? await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/') + '='), (unit) => unit.charCodeAt(0)),
        })
        setSubscription(current)
        const saved = await fetch(endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...current.toJSON(), locale }),
        })
        if (!saved.ok) throw new Error()
        setActive(true)
        setMessage(copy.on)
      }
    } catch (error) {
      setMessage(error instanceof DOMException && error.name === 'NotAllowedError' ? copy.denied : copy.failed)
    } finally {
      setBusy(false)
    }
  }

  if (!publicKey) return null
  return <div className="browser-reminder">
    {registration && <button className="button" type="button" disabled={busy} onClick={() => void toggle()}>
      {active ? copy.disable : copy.enable}
    </button>}
    {message && <p role="status">{message}</p>}
  </div>
}
