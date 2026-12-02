import type { Transaction } from './content'
import { comparisons, comparisonContestants, comparisonTranslations, contestants, contestantTranslations, voteAggregates } from './schema'
import { starterText } from './seed-political-text'

const matchups = [
  {
    id: 'dc9a727a-c52a-4e85-bcb6-bcd386e4375d',
    slug: 'simultaneous-vs-staggered-elections', text: 'electionTiming',
    options: ['c6465103-b4cf-4a46-9cd9-0e055df88102', '237ebbb1-e7a9-4ef2-a134-a6d87477589f'],
  },
  {
    id: '6cee5e1e-bda3-47ca-8c05-f5f393b4e00d',
    slug: 'single-choice-vs-ranked-choice-ballots', text: 'ballotSystem',
    options: ['ab66a5e4-679d-4940-aa24-513d4a77f9dc', '6c4864bd-969f-460d-8d5d-49de1552575a'],
  },
  {
    id: '8ee5090f-1d6a-424e-9700-465e32a35bba',
    slug: 'direct-vs-indirect-mayoral-elections', text: 'mayoralVote',
    options: ['c97ec28f-a9a6-48a6-aab8-8a33a16deb52', 'acfb0fc4-9e3d-4687-9aea-61c79030c4bd'],
  },
] as const

export async function seedElectionMatchups(tx: Transaction, categoryId: string, adminId: string) {
  const now = new Date()
  const deadline = new Date(now.getTime() + 90 * 86_400_000)
  const directory = await tx.query.languages.findMany()
  for (const matchup of matchups) {
    await tx.insert(contestants).values(matchup.options.map((id, index) => ({
      id, status: 'PUBLISHED' as const, accentColor: index === 0 ? '#b76b2a' : '#357660',
    }))).onConflictDoNothing()
    await tx.insert(comparisons).values({
      id: matchup.id, categoryId, status: 'PUBLISHED', votingPolicy: 'CAPTCHA_GUEST',
      votingStartsAt: now, votingEndsAt: deadline, prizePoolEnabled: false, publishedAt: now, createdBy: adminId,
    }).onConflictDoNothing()
    for (const language of directory) {
      const text = starterText(language.code)
      if (!text) continue
      const [title, description, firstName, firstIntro, secondName, secondIntro] = text[matchup.text]
      await tx.insert(comparisonTranslations).values({
        comparisonId: matchup.id, languageId: language.id, slug: matchup.slug, title, description,
      }).onConflictDoNothing()
      await tx.insert(contestantTranslations).values([
        { contestantId: matchup.options[0], name: firstName, introduction: firstIntro, description: firstIntro },
        { contestantId: matchup.options[1], name: secondName, introduction: secondIntro, description: secondIntro },
      ].map((content) => ({ ...content, languageId: language.id }))).onConflictDoNothing()
    }
    const entrants = matchup.options.map((contestantId, displayOrder) => ({ comparisonId: matchup.id, contestantId, displayOrder }))
    await tx.insert(comparisonContestants).values(entrants).onConflictDoNothing()
    await tx.insert(voteAggregates).values(entrants).onConflictDoNothing()
  }
}
