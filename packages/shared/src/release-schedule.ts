import { randomInt } from 'node:crypto'

export type PlannedRelease = { scheduledAt: Date; voteIncrement: number }
type Schedule = {
  totalVotes: number; startAt: Date; endAt: Date; scheduleType: 'UNIFORM' | 'RANDOMIZED' | 'CUSTOM';
  steps?: number; milestones?: PlannedRelease[];
}

export class ScheduleError extends Error {}

export function planReleaseSchedule(input: Schedule): PlannedRelease[] {
  const { totalVotes, startAt, endAt, scheduleType, milestones } = input
  const start = startAt.getTime()
  const end = endAt.getTime()
  const span = end - start
  if (!Number.isSafeInteger(totalVotes) || totalVotes <= 0 || !Number.isFinite(span) || span <= 0) {
    throw new ScheduleError('A release needs a positive total and a valid window.')
  }
  if (scheduleType === 'CUSTOM') {
    if (!milestones?.length || milestones.length > 300) throw new ScheduleError('Add 1 to 300 release milestones.')
    const points = [...milestones].sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
    let sum = 0
    let previous = -Infinity
    for (const point of points) {
      const time = point.scheduledAt.getTime()
      if (!Number.isFinite(time) || time < start || time > end || time <= previous ||
        !Number.isSafeInteger(point.voteIncrement) || point.voteIncrement <= 0) {
        throw new ScheduleError('Milestones need distinct times in the release window and positive totals.')
      }
      previous = time
      sum += point.voteIncrement
    }
    if (sum !== totalVotes) throw new ScheduleError('Milestones must sum to the collected vote total.')
    return points
  }

  const count = Math.min(totalVotes, span, input.steps ?? 20)
  if (!Number.isInteger(count) || count < 1 || count > 300) throw new ScheduleError('Use 1 to 300 release steps.')
  const weights = Array.from({ length: count }, () => scheduleType === 'RANDOMIZED' ? randomInt(1, 101) : 1)
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0)
  let allocated = 0
  let seenWeight = 0
  return weights.map((weight, index) => {
    seenWeight += weight
    const cumulative = Math.floor((totalVotes - count) * seenWeight / weightSum)
    const voteIncrement = 1 + cumulative - allocated
    allocated = cumulative
    const low = Math.floor(span * index / count)
    const high = Math.floor(span * (index + 1) / count)
    const offset = scheduleType === 'RANDOMIZED' ? low + randomInt(Math.min(high - low, 2 ** 47 - 1)) : high
    return { scheduledAt: new Date(start + offset), voteIncrement }
  })
}

export const releaseQueueName = 'vote-release'
export const releaseJobName = 'publish-collected-votes'
export type ReleaseJob = { eventId: string; scheduledAt?: number }
export type QueuedRelease = { id: string; uniqueJobKey: string; scheduledAt: Date }

export const toReleaseJob = (event: QueuedRelease) => ({
  name: releaseJobName, data: { eventId: event.id, scheduledAt: event.scheduledAt.getTime() },
  opts: { jobId: event.uniqueJobKey, delay: Math.max(0, event.scheduledAt.getTime() - Date.now()),
    attempts: 5, backoff: { type: 'exponential' as const, delay: 1000 }, removeOnComplete: true, removeOnFail: true },
})
