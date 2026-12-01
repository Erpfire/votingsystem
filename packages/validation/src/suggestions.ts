import { z } from 'zod'

const contestantId = z.uuid().transform((value) => value.toLowerCase())
export const matchupPair = z.object({ firstId: contestantId, secondId: contestantId })
  .refine(({ firstId, secondId }) => firstId !== secondId, 'Choose two different contestants.')
export const suggestMatchupInput = matchupPair.safeExtend({
  categoryId: z.uuid(),
  description: z.string().trim().max(1000).default(''),
})
export const reviewSuggestionInput = z.object({ action: z.enum(['approve', 'reject']) })

export type MatchupPair = z.output<typeof matchupPair>
export type MatchupProposal = z.output<typeof suggestMatchupInput>
