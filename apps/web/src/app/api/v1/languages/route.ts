import { cachePublic } from '@/lib/public-cache'
import { localeDirectory } from '@/lib/localization'

export async function GET() {
  return Response.json(await cachePublic(['languages'], async () => (await localeDirectory()).filter(({ isEnabled }) => isEnabled).map(({
    code, name, nativeName, direction, isDefault, isFallback,
  }) => ({ code, name, nativeName, direction, isDefault, isFallback }))))
}
