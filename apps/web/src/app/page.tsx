import { LocalizedHome } from '@/components/localized-home'
import { alternatePaths, getLocale, pageMetadata } from '@/lib/localization'
import { deskCopy, homePath } from '@voting/i18n'

export async function generateMetadata() {
  const locale = (await getLocale())!
  const copy = deskCopy(locale.code)
  return pageMetadata({ title: copy.brand, description: copy.lead, path: homePath(locale.code),
    alternates: await alternatePaths(locale) })
}

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return <LocalizedHome locale={(await getLocale())!} query={(await searchParams).q} />
}
