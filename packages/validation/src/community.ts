import { z } from 'zod'

export const newComment = z.object({
  body: z.string().trim().min(3).max(2000),
  contestantId: z.uuid().optional(),
  parentId: z.uuid().optional(),
}).strict()
export const commentReportInput = z.object({ reason: z.string().trim().min(3).max(500) }).strict()
export const moderationAction = z.object({
  action: z.enum(['approve', 'hide', 'delete', 'suspend_user']),
  reason: z.string().trim().max(500).default(''),
}).strict()
export const prizePayoutInput = z.object({
  payoutStatus: z.enum(['CONTACTED', 'PAID', 'FORFEITED']), adminNotes: z.string().trim().max(3000).default(''),
}).strict()
export type NewComment = z.output<typeof newComment>
export type ModerationAction = z.output<typeof moderationAction>
