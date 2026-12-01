import Link from 'next/link'
import { notFound } from 'next/navigation'
import { publicCategories, publicComparisons } from '@voting/database'
import { MatchupList } from '@/components/public-content'
import { getDatabase, getDefaultLocale } from '@/lib/database'

export default async function Category({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const locale = await getDefaultLocale()
  const db = getDatabase()
  const [categories, matches] = await Promise.all([
    publicCategories(db, locale.id), publicComparisons(db, locale.id, { category: slug }),
  ])
  const category = categories.find((item) => item.slug === slug)
  if (!category) notFound()
  return (
    <section className="match-detail">
      <nav aria-label="Breadcrumbs" className="breadcrumbs"><Link href="/">Matchups</Link></nav>
      <header className="match-head"><h1>{category.name}</h1>{category.description && <p>{category.description}</p>}</header>
      <MatchupList matches={matches} />
    </section>
  )
}
