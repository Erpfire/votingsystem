import { localeDirectory } from '@/lib/localization'

export async function GET() {
  const directory = await localeDirectory()
  return Response.json(directory.filter(({ isEnabled }) => isEnabled).map(({
    code, name, nativeName, direction, isDefault, isFallback,
  }) => ({ code, name, nativeName, direction, isDefault, isFallback })))
}
