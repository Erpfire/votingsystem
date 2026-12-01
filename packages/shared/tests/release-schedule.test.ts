import { expect, test } from 'vitest'
import { planReleaseSchedule } from '../src'

const startAt = new Date('2027-01-01T00:00:00Z')
const endAt = new Date('2027-01-01T01:00:00Z')

test.each(['UNIFORM', 'RANDOMIZED'] as const)('%s schedules preserve the exact collected total', (scheduleType) => {
  const events = planReleaseSchedule({ startAt, endAt, scheduleType, totalVotes: 203, steps: 12 })
  expect(events).toHaveLength(12)
  expect(events.reduce((sum, { voteIncrement }) => sum + voteIncrement, 0)).toBe(203)
  expect(new Set(events.map(({ scheduledAt }) => scheduledAt.getTime())).size).toBe(12)
  expect(events.every(({ scheduledAt, voteIncrement }) => scheduledAt >= startAt && scheduledAt <= endAt && voteIncrement > 0)).toBe(true)
})

test('custom schedules reject a mismatched total', () => {
  expect(() => planReleaseSchedule({ startAt, endAt, scheduleType: 'CUSTOM', totalVotes: 2,
    milestones: [{ scheduledAt: new Date('2027-01-01T00:30:00Z'), voteIncrement: 1 }],
  })).toThrow('Milestones must sum')
})
