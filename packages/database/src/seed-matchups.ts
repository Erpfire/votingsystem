import type { Transaction } from './content'
import { comparisons, comparisonContestants, comparisonTranslations, contestants, contestantTranslations, voteAggregates } from './schema'

const samples = [
  {
    id: '6ac6fe4b-7d5b-40ad-8c1d-0ecc2cfaf341',
    slug: 'metro-rail-vs-city-buses', civic: true,
    en: ['Metro rail vs city buses', 'Which would you prioritise for everyday travel in Indian cities?'],
    hi: ['मेट्रो रेल बनाम सिटी बसें', 'भारतीय शहरों में रोज़मर्रा के सफ़र के लिए आप किसे प्राथमिकता देंगे?'],
    options: [
      { id: '92e59d77-8bdf-4345-afaa-b64bc5aede18', en: ['Metro rail', 'Rapid transit on dedicated tracks.'],
        hi: ['मेट्रो रेल', 'समर्पित पटरियों पर तेज़ सार्वजनिक परिवहन।'] },
      { id: '47591819-11d6-4bec-86b9-82d5abece023', en: ['City buses', 'Street-level public transport with flexible routes.'],
        hi: ['सिटी बसें', 'लचीले मार्गों वाली सड़क आधारित सार्वजनिक परिवहन सेवा।'] },
    ],
  },
  {
    id: 'cb4a65a7-0102-44bf-99dd-9b97c17b5531',
    slug: 'upi-vs-cash', civic: false,
    en: ['UPI vs cash', 'How do you prefer to pay for everyday purchases?'],
    hi: ['यूपीआई बनाम नकद', 'रोज़मर्रा की खरीदारी में आप किससे भुगतान करना पसंद करते हैं?'],
    options: [
      { id: '141e32cd-548a-48fc-a0dc-17c4ba67d241', en: ['UPI', 'Instant digital payments through participating apps.'],
        hi: ['यूपीआई', 'समर्थित ऐप के ज़रिए तुरंत डिजिटल भुगतान।'] },
      { id: 'ead3bc4c-a50b-4b64-802e-5de6c087057b', en: ['Cash', 'Physical notes and coins for face-to-face payments.'],
        hi: ['नकद', 'आमने-सामने लेनदेन के लिए नोट और सिक्के।'] },
    ],
  },
  {
    id: 'c0ba493b-5c06-44be-9cf0-cc37ca5ac500',
    slug: 'print-vs-e-books', civic: false,
    en: ['Printed books vs e-books', 'Which format do you reach for when you want to read?'],
    hi: ['छपी किताबें बनाम ई-बुक', 'पढ़ने के लिए आप कौन-सा प्रारूप चुनते हैं?'],
    options: [
      { id: '1dc516f2-375a-4baf-a753-4e003f73ce3f', en: ['Printed books', 'Bound paper editions you can read without a screen.'],
        hi: ['छपी किताबें', 'काग़ज़ पर छपी किताबें जिन्हें बिना स्क्रीन पढ़ सकते हैं।'] },
      { id: '6d9e6ab5-f53c-4fd8-9c66-1b873a532137', en: ['E-books', 'Digital editions for phones, tablets, and e-readers.'],
        hi: ['ई-बुक', 'फ़ोन, टैबलेट और ई-रीडर के लिए डिजिटल संस्करण।'] },
    ],
  },
] as const

export async function seedSampleMatchups(tx: Transaction, categories: { civic: string; technology: string }, adminId: string) {
  const now = new Date()
  const deadline = new Date(now.getTime() + 90 * 86_400_000)
  const directory = await tx.query.languages.findMany()
  for (const sample of samples) {
    await tx.insert(contestants).values(sample.options.map(({ id }, index) => ({
      id, status: 'PUBLISHED' as const, accentColor: index === 0 ? '#b76b2a' : '#357660',
    }))).onConflictDoNothing()
    await tx.insert(comparisons).values({
      id: sample.id, categoryId: sample.civic ? categories.civic : categories.technology, status: 'PUBLISHED',
      votingPolicy: 'CAPTCHA_GUEST', votingStartsAt: now, votingEndsAt: deadline,
      prizePoolEnabled: false, publishedAt: now, createdBy: adminId,
    }).onConflictDoNothing()
    for (const language of directory) {
      const code = language.code
      if (code !== 'en' && code !== 'hi') continue
      const [title, description] = sample[code]
      await tx.insert(comparisonTranslations).values({
        comparisonId: sample.id, languageId: language.id, slug: sample.slug, title, description,
      }).onConflictDoNothing()
      await tx.insert(contestantTranslations).values(sample.options.map((option) => ({
        contestantId: option.id, languageId: language.id, name: option[code][0], introduction: option[code][1],
        description: option[code][1],
      }))).onConflictDoNothing()
    }
    const entrants = sample.options.map((option, displayOrder) => ({ comparisonId: sample.id, contestantId: option.id, displayOrder }))
    await tx.insert(comparisonContestants).values(entrants).onConflictDoNothing()
    await tx.insert(voteAggregates).values(entrants).onConflictDoNothing()
  }
}
