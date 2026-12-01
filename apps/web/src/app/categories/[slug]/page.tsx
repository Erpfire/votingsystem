import { notFound, permanentRedirect } from 'next/navigation'
import { categoryPath } from '@voting/i18n'
import { categoryFor, getLocale } from '@/lib/localization'

export default async function Category({ params }: { params: Promise<{ slug: string }> }) {
  const locale = (await getLocale())!
  const category = await categoryFor(locale, (await params).slug)
  if (!category) notFound()
  permanentRedirect(categoryPath(locale.code, category.slug))
}
