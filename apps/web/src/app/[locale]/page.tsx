import { notFound } from 'next/navigation'
import { deskCopy, homePath } from '@voting/i18n'
import { LocalizedHome } from '@/components/localized-home'
import { alternatePaths, getLocale, pageMetadata } from '@/lib/localization'

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string | string[] }> }

export async function generateMetadata({ params }: Props) {
  const locale = await getLocale((await params).locale)
  if (!locale) return {}
  const copy = deskCopy(locale.code)
  return pageMetadata({ title: copy.brand, description: copy.lead, path: homePath(locale.code),
    alternates: await alternatePaths(locale) })
}

export default async function Home({ params, searchParams }: Props) {
  const locale = await getLocale((await params).locale)
  if (!locale) notFound()
  return <LocalizedHome locale={locale} query={(await searchParams).q} />
}
