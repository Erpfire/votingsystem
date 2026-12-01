import Link from 'next/link'
import { notFound } from 'next/navigation'
import { publicComparisons } from '@voting/database'
import { categoryPath, deskCopy, homePath } from '@voting/i18n'
import { MatchupList } from '@/components/public-content'
import { LanguageLinks } from '@/components/language-links'
import { getDatabase } from '@/lib/database'
import { alternatePaths, categoryFor, getLocale, pageMetadata } from '@/lib/localization'

type Props = { params: Promise<{ locale: string; categorySlug: string }> }

async function info({ params }: Props) {
  const { locale: code, categorySlug } = await params
  const locale = await getLocale(code)
  if (!locale) notFound()
  const category = await categoryFor(locale, categorySlug)
  if (!category) notFound()
  return { locale, category }
}

export async function generateMetadata(props: Props) {
  const { locale, category } = await info(props)
  return pageMetadata({ title: category.seoTitle || category.name, description: category.seoDescription || category.description,
    path: categoryPath(locale.code, category.slug), indexed: category.languageId === locale.id,
    alternates: await alternatePaths(locale, { categoryId: category.id }) })
}

export default async function Category(props: Props) {
  const { locale, category } = await info(props)
  const copy = deskCopy(locale.code)
  const [matches, alternatives] = await Promise.all([
    publicComparisons(getDatabase(), locale.langIds, { categoryId: category.id }),
    alternatePaths(locale, { categoryId: category.id }),
  ])
  return <section className="match-detail">
    <LanguageLinks links={alternatives} locale={locale.code} />
    <nav aria-label={copy.breadcrumbs} className="breadcrumbs"><Link href={homePath(locale.code)}>{copy.matchups}</Link></nav>
    <header className="match-head"><h1>{category.name}</h1>{category.description && <p>{category.description}</p>}</header>
    {category.imageUrl && <img className="category-image" src={category.imageUrl} alt="" width={900} height={360} />}
    <MatchupList matches={matches} locale={locale.code} />
  </section>
}
