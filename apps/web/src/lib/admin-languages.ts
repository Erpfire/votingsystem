import { saveLanguage, saveTranslation } from '@voting/database'
import {
  categoryTranslationInput, comparisonTranslationInput, contestantTranslationInput, languageInput,
} from '@voting/validation'
import { z } from 'zod'
import { contentAdmin, ContentInputError, kindInput } from './admin-content'
import { getDatabase } from './database'
import type { getCurrentAccount } from './auth'

export async function languageAdmin() {
  const account = await contentAdmin()
  return account && account.role !== 'EDITOR' ? account : null
}

const translationAddress = z.object({ kind: kindInput, entityId: z.uuid(), languageId: z.uuid() })
type Account = NonNullable<Awaited<ReturnType<typeof getCurrentAccount>>>

export function updateLanguage(actor: Account, input: unknown, id?: string) {
  const result = languageInput.safeParse(input)
  if (!result.success) throw new ContentInputError(result.error.issues[0].message)
  return saveLanguage(getDatabase(), result.data, actor.id, id)
}

export function updateTranslation(actor: Account, input: unknown) {
  const envelope = z.object({ address: translationAddress, fields: z.unknown() }).safeParse(input)
  if (!envelope.success) throw new ContentInputError('Choose a valid record and language.')
  const { address, fields } = envelope.data
  const base = { entityId: address.entityId, languageId: address.languageId, actorId: actor.id }
  if (address.kind === 'categories') {
    const result = categoryTranslationInput.safeParse(fields)
    if (!result.success) throw new ContentInputError(result.error.issues[0].message)
    return saveTranslation(getDatabase(), { ...base, kind: 'categories', input: result.data })
  }
  if (address.kind === 'comparisons') {
    const result = comparisonTranslationInput.safeParse(fields)
    if (!result.success) throw new ContentInputError(result.error.issues[0].message)
    return saveTranslation(getDatabase(), { ...base, kind: 'comparisons', input: result.data })
  }
  const result = contestantTranslationInput.safeParse(fields)
  if (!result.success) throw new ContentInputError(result.error.issues[0].message)
  return saveTranslation(getDatabase(), { ...base, kind: 'contestants', input: result.data })
}
