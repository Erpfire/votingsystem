import { z } from 'zod'
import { stateCode } from './voting'

const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value))
const votes = z.number().int().min(1).max(2_147_483_647)
export const batchInput = z.object({
  requestId: z.uuid(), comparisonId: z.uuid(), contestantId: z.uuid(), stateCode: stateCode.default('UNSPEC'),
  totalVotes: votes, startAt: instant, endAt: instant, scheduleType: z.enum(['UNIFORM', 'RANDOMIZED', 'CUSTOM']),
  steps: z.number().int().min(1).max(300).optional(),
  milestones: z.array(z.object({ scheduledAt: instant, voteIncrement: votes })).max(300).optional(),
  notes: z.string().trim().max(3000).default(''),
}).strict()
export type BatchInput = z.output<typeof batchInput>

export const batchAction = z.enum(['pause', 'resume', 'accelerate', 'cancel'])
export const accelerateInput = z.object({ endAt: instant }).strict()
export type BatchAction = z.output<typeof batchAction>
