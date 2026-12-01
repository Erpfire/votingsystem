'use client'

import { useCallback, useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import type { PublicVoteResults } from '@voting/database'

export function useLiveResults(initial: PublicVoteResults, endpoint?: string) {
  const [results, setResults] = useState(initial)
  const [connected, setConnected] = useState(false)

  const applyResults = useCallback((next: PublicVoteResults) => {
    if (next.comparisonId !== initial.comparisonId || !/^\d+$/.test(next.revision)) return
    setResults((current) => BigInt(next.revision) >= BigInt(current.revision) ? next : current)
  }, [initial.comparisonId])

  useEffect(() => {
    if (!endpoint) return
    const id = initial.comparisonId
    const socket = io(endpoint, { auth: { comparisonId: id }, transports: ['websocket'], autoConnect: false })
    const abort = new AbortController()

    async function refresh() {
      try {
        const response = await fetch('/api/v1/comparisons/' + id + '/results', {
          cache: 'no-store', signal: abort.signal,
        })
        if (response.ok && !abort.signal.aborted) applyResults(await response.json())
      } catch {
        // The next connection and the next committed event both refresh the results.
      }
    }

    socket.on('vote:results', applyResults)
    socket.on('connect', () => { setConnected(true); void refresh() })
    socket.on('disconnect', () => setConnected(false))
    socket.connect()
    return () => {
      abort.abort()
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [initial.comparisonId, endpoint, applyResults])

  return { results, applyResults, connected }
}
