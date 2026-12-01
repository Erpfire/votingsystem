'use client'

import { useEffect, useState } from 'react'

export function PollCountdown({ end, label, dayLabel, locale }: {
  end: number; label: string; dayLabel: string; locale: string
}) {
  const [now, setNow] = useState<number | undefined>()
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (now === undefined || now >= end) return null

  const secondsLeft = Math.ceil((end - now) / 1000)
  const days = Math.floor(secondsLeft / 86400)
  const component = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 })
  const digits = [Math.floor(secondsLeft / 3600) % 24, Math.floor(secondsLeft / 60) % 60, secondsLeft % 60]
  return <p className="poll-countdown"><span>{label}</span>
    <b>{days > 0 && <>{new Intl.NumberFormat(locale).format(days)} {dayLabel} · </>}
      <span dir="ltr">{digits.map((value) => component.format(value)).join(':')}</span></b>
  </p>
}
