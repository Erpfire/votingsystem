import { z } from 'zod'

export const publishState = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
export const contentSlug = z.string().trim().toLowerCase().min(1).max(140)
  .regex(/^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u, 'Use words or numbers joined by hyphens.')
export const categorySlug = contentSlug.refine((value) => !['build', 'picks', 'results'].includes(value),
  'Choose a slug other than build, picks, or results.')
const label = z.string().trim().min(1).max(180)
const body = z.string().trim().min(1).max(10_000)
const blankableBody = z.string().trim().max(10_000)
const stat = z.object({
  key: contentSlug, label, value: z.number().nonnegative(), max: z.number().positive(),
}).refine((entry) => entry.value <= entry.max, 'A statistic cannot exceed its scale.')
const section = z.object({ key: contentSlug, title: label, content: body })
const common = { status: publishState,
  uploadKey: z.string().regex(/^incoming\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/).optional(),
}

export const categoryInput = z.object({
  ...common, name: label, slug: categorySlug, description: blankableBody,
  parentId: z.uuid().nullable().default(null), sortOrder: z.number().int().min(0).default(0),
})

export const contestantInput = z.object({
  ...common, name: label, introduction: body, description: body,
  accentColor: z.string().regex(/^#[a-f0-9]{6}$/i).nullable().default(null),
  stats: z.array(stat).max(24).default([]), sections: z.array(section).max(24).default([]),
}).refine((entry) => new Set(entry.stats.map((field) => field.key)).size === entry.stats.length
  && new Set(entry.sections.map((field) => field.key)).size === entry.sections.length, 'Stat and section keys must be unique.')

export const pollPolicy = z.enum(['ONE_PER_SESSION', 'ONE_PER_ACCOUNT', 'ONE_PER_INTERVAL', 'RATE_LIMITED', 'CAPTCHA_GUEST'])
export const contestantSelection = z.array(z.uuid()).min(2).max(30).refine((ids) => new Set(ids).size === ids.length, 'Select distinct contestants.')
export const comparisonInput = z.object({
  status: publishState, title: label, slug: contentSlug, description: body, categoryId: z.uuid(),
  contestantIds: contestantSelection,
  votingStartsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  votingEndsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  votingStatus: z.enum(['OPEN', 'PAUSED', 'CLOSED', 'SCHEDULED']).default('OPEN'),
  votingPolicy: pollPolicy.default('ONE_PER_SESSION'),
  votingPolicyConfig: z.object({
    intervalSeconds: z.number().int().min(60).max(2_592_000).optional(),
    maxVotes: z.number().int().min(1).max(100).optional(),
    windowSeconds: z.number().int().min(60).max(2_592_000).optional(),
  }).default({}),
  isFeatured: z.boolean().default(false),
  prizePoolEnabled: z.boolean().default(true),
}).refine((value) => value.votingStartsAt < value.votingEndsAt, 'Closing time must follow opening time.')

export const imageUploadInput = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  size: z.number().int().positive().max(5 * 1024 * 1024),
})

export type CategoryInput = z.output<typeof categoryInput>
export type ContestantInput = z.output<typeof contestantInput>
export type ComparisonInput = z.output<typeof comparisonInput>
