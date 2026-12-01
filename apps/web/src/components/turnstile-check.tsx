'use client'

import Script from 'next/script'
import { useEffect, useRef } from 'react'

type Turnstile = {
  render(element: HTMLElement, options: {
    sitekey: string; action: string; cData: string; callback: (token: string) => void;
    'expired-callback': () => void; 'error-callback': () => void;
  }): string
  remove(id: string): void
}

export function TurnstileCheck({ siteKey, comparisonId, setToken }: {
  siteKey: string; comparisonId: string; setToken: (token: string) => void
}) {
  const slot = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const client = () => (window as Window & { turnstile?: Turnstile }).turnstile

  useEffect(() => () => {
    if (widget.current) client()?.remove(widget.current)
    widget.current = null
  }, [])

  function render() {
    if (!slot.current || widget.current) return
    widget.current = client()?.render(slot.current, {
      sitekey: siteKey, action: 'vote', cData: comparisonId, callback: setToken,
      'expired-callback': () => setToken(''), 'error-callback': () => setToken(''),
    }) ?? null
  }

  return <div className="voter-check">
    <Script id="voting-turnstile" src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      strategy="afterInteractive" onReady={render} />
    <div ref={slot} />
  </div>
}
