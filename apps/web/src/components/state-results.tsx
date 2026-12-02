'use client'

import type { PublicComparison, PublicVoteResults } from '@voting/database'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { deskCopy, stateName } from '@voting/i18n'

export function StateResults({ candidates, results, locale }: {
  candidates: PublicComparison['candidates']; results: PublicVoteResults; locale: string
}) {
  const copy = deskCopy(locale)
  const number = new Intl.NumberFormat(locale)
  const groups = new Map<string, { name: string; votes: Map<string, bigint> }>()
  for (const item of results.states) {
    if (item.stateCode === 'UNSPEC') continue
    const state = groups.get(item.stateCode) ?? { name: stateName(locale, item.stateCode, item.stateName), votes: new Map() }
    state.votes.set(item.contestantId, BigInt(item.totalVotes))
    groups.set(item.stateCode, state)
  }
  const states = [...groups].map(([code, state]) => ({
    code, ...state, total: [...state.votes.values()].reduce((a, b) => a + b, 0n),
  })).filter(({ total }) => total > 0n).sort((a, b) => a.total === b.total ? a.name.localeCompare(b.name, locale) : a.total > b.total ? -1 : 1)

  const colors = ['#b45417', '#216b4c', '#315b8f', '#864879']
  const chart = states.slice(0, 8).map((state) => ({
    name: state.code,
    ...Object.fromEntries(candidates.map(({ id }) => [id, Number(state.votes.get(id) ?? 0n)])),
  }))

  return <section className="state-breakdown" aria-label={copy.stateResults}>
    <h2>{copy.stateResults}</h2>
    {states.length === 0 ? <p>{copy.noStateResults}</p> :
      <>
        <div className="state-chart" aria-hidden="true" style={{ height: 38 + 34 * chart.length }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} layout="vertical" margin={{ left: 2, right: 15 }}>
              <XAxis type="number" allowDecimals={false} tickFormatter={(value: number) => number.format(value)} />
              <YAxis type="category" dataKey="name" width={39} />
              {candidates.map((candidate, index) => <Bar key={candidate.id} dataKey={candidate.id} stackId="votes"
                fill={candidate.accentColor ?? colors[index % colors.length]} isAnimationActive={false} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ol className="state-leaderboard">{states.map((state) => (
        <li key={state.code}>
          <div className="state-row-title"><strong>{state.name}</strong><span>{number.format(state.total)} {copy.stateTotal}</span></div>
          <div className="result-track" aria-hidden="true">
            {candidates.map((candidate, index) => <span key={candidate.id} style={{
              flexGrow: Number((state.votes.get(candidate.id) ?? 0n) * 10_000n / state.total),
              background: candidate.accentColor ?? colors[index % colors.length],
            }} />)}
          </div>
          <ul className="state-labels">
            {candidates.map((candidate) =>
              <li key={candidate.id}>{candidate.name} · {number.format(state.votes.get(candidate.id) ?? 0n)}</li>)}
          </ul>
        </li>
      ))}</ol></>}
  </section>
}
