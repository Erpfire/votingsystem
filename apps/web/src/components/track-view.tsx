'use client'

import { useEffect, useRef } from 'react'

export function TrackView({ comparisonId, locale }: { comparisonId: string; locale: string }) {
  const visited = useRef('')
  useEffect(() => {
    const key = comparisonId + '/' + locale
    if (visited.current === key) return
    visited.current = key
    void fetch('/api/v1/comparisons/' + comparisonId + '/view?locale=' + encodeURIComponent(locale), {
      method: 'POST', keepalive: true,
    }).catch(() => {})
  }, [comparisonId, locale])
  return null
}
