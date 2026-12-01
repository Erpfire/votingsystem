import { z } from 'zod'

export const stateCode = z.string().regex(/^[A-Z]{2,8}$/)
export const voteRequest = z.object({
  contestantId: z.uuid(), stateCode, idempotencyKey: z.uuid(),
  captchaToken: z.string().min(1).max(2048).optional(),
}).strict()
export const profileUpdate = z.object({
  defaultStateCode: stateCode.nullable().optional(), emailOptIn: z.boolean().optional(), dailyReminderOptIn: z.boolean().optional(),
}).strict().refine((input) => Object.keys(input).length > 0, 'Provide an account preference.')
export type VoteRequest = z.output<typeof voteRequest>
export type ProfileUpdate = z.output<typeof profileUpdate>
