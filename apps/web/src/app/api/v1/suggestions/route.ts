import { existingPair, publicComparisons, suggestMatchup } from '@voting/database'
import { matchupPath } from '@voting/i18n'
import { localeCode, matchupPair, suggestMatchupInput } from '@voting/validation'
import { getDatabase } from '@/lib/database'
import { getCurrentAccount } from '@/lib/auth'
import { contentError, sameOrigin } from '@/lib/admin-content'
import { getLocale, type DeskLocale } from '@/lib/localization'

async function requestedLocale(request: Request) {
  const code = localeCode.optional().safeParse(new URL(request.url).searchParams.get('locale') ?? undefined)
  return code.success ? getLocale(code.data) : null
}

async function publicPath(locale: DeskLocale, id?: string) {
  if (!id) return null
  const [match] = await publicComparisons(getDatabase(), locale.langIds, { id, limit: 1 })
  return match ? matchupPath(locale.code, match.category.slug, match.slug) : null
}

export async function GET(request: Request) {
  const pair = matchupPair.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!pair.success) return Response.json({ error: 'Choose two different contestants.' }, { status: 400 })
  const locale = await requestedLocale(request)
  if (!locale) return Response.json({ error: 'Language not found.' }, { status: 404 })
  return Response.json({ href: await publicPath(locale, await existingPair(getDatabase(), pair.data)) })
}

export async function POST(request: Request) {
  const account = await getCurrentAccount()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Sign in with a verified account to suggest a matchup.' }, { status: 403 })
  try {
    const input = suggestMatchupInput.safeParse(await request.json())
    if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 })
    const locale = await requestedLocale(request)
    if (!locale) return Response.json({ error: 'Language not found.' }, { status: 404 })
    const result = await suggestMatchup(getDatabase(), input.data, account)
    const href = await publicPath(locale, result.comparisonId)
    return Response.json({ ...result, href }, { status: result.created ? 201 : 200 })
  } catch (error) {
    return contentError(error)
  }
}
