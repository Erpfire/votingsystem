import { z } from 'zod'
import type { PublicComparison } from '@voting/database'
import { contentSlug, localeCode } from '@voting/validation'
import { getLocale } from './localization'

const publicQuery = z.object({
  locale: localeCode.optional(), category: contentSlug.optional(), search: z.string().trim().max(100).optional(),
  sort: z.enum(['trending', 'popular', 'recent']).optional(),
  page: z.coerce.number().int().positive().max(10_000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
})
export async function publicCatalogParams(request: Request) {
  const result = publicQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!result.success) return { error: Response.json({ error: 'Invalid catalog filters.' }, { status: 400 }) }
  const { locale, ...filter } = result.data
  const language = await getLocale(locale)
  if (!language) return { error: Response.json({ error: 'Language not found.' }, { status: 404 }) }
  return { language, filter }
}

export function publicMatchJson(match: PublicComparison) {
  return { ...match, candidates: match.candidates.map((candidate) => ({
    ...candidate, totalVotes: (candidate.totalVotes ?? 0n).toString(),
  })) }
}
