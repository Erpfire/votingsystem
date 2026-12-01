import {
  archiveContent, ContentConflict, contentIndex, hasRole, saveCategory, saveComparison, saveContestant,
  type ContentKind,
} from '@voting/database'
import { categoryInput, comparisonInput, contestantInput } from '@voting/validation'
import { z } from 'zod'
import { getCurrentAccount } from './auth'
import { getDatabase, getDefaultLocale } from './database'
import { scheduleMatchupClose } from './close-schedule'
import { finalizeImage } from './media'

export const kindInput = z.enum(['categories', 'contestants', 'comparisons'])

export async function contentAdmin() {
  const account = await getCurrentAccount()
  return account && hasRole(account, ['SUPER_ADMIN', 'ADMIN', 'EDITOR']) ? account : null
}

export async function loadAdminContent() {
  const { id } = await getDefaultLocale()
  return contentIndex(getDatabase(), id)
}

export class ContentInputError extends Error {}
function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (result.success) return result.data
  const problem = result.error.issues[0]
  throw new ContentInputError((problem.path.length ? problem.path.join('.') + ' — ' : '') + problem.message)
}

export async function persistContent(kind: ContentKind, input: unknown, actorId: string, id?: string) {
  const language = await getDefaultLocale()
  const db = getDatabase()
  const context = { languageId: language.id, actorId, id }
  switch (kind) {
    case 'categories': return saveCategory(db, parse(categoryInput, input), context)
    case 'comparisons': {
      const data = parse(comparisonInput, input)
      const saved = await saveComparison(db, data, context)
      if (saved && data.status === 'PUBLISHED') await scheduleMatchupClose(saved, data.votingEndsAt)
      return saved
    }
    case 'contestants': {
      const data = parse(contestantInput, input)
      const imageKey = data.uploadKey ? await finalizeImage(data.uploadKey, actorId) : undefined
      return saveContestant(db, data, context, imageKey)
    }
  }
}

export function removeContent(kind: ContentKind, id: string, actorId: string) {
  return archiveContent(getDatabase(), kind, id, actorId)
}

export function contentError(error: unknown) {
  if (error instanceof ContentConflict) return Response.json({ error: error.message }, { status: 409 })
  if (error instanceof ContentInputError || error instanceof SyntaxError) {
    return Response.json({ error: error instanceof SyntaxError ? 'Invalid JSON.' : error.message }, { status: 400 })
  }
  const cause = (error as { cause?: { code?: string } })?.cause
  if (cause?.code === '23505') return Response.json({ error: 'That slug is already in use for this language.' }, { status: 409 })
  if (cause?.code === '23503') return Response.json({ error: 'A selected record no longer exists.' }, { status: 409 })
  console.error('Content operation failed', error instanceof Error ? error.name : 'Unknown error')
  return Response.json({ error: 'The content operation failed. Try again.' }, { status: 500 })
}

export { sameOrigin } from './request-origin'
