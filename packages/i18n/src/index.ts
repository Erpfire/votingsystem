export type Locale = { code: string; direction: 'ltr' | 'rtl' }

const english = {
  skip: 'Skip to content', brand: 'Voting Desk', navigation: 'Main', matchups: 'Matchups', signIn: 'Sign in',
  account: 'My account', tagline: 'Independent community polling', pulse: 'The public pulse', country: 'India’s',
  desk: 'Voting Desk', lead: 'Explore the matchups shaping India’s conversation and see where the public stands.',
  explore: 'Explore', featured: 'Featured matchup', openFeatured: 'View featured matchup', details: 'Matchup details',
  browse: 'Browse matchups', search: 'Search', searchMatchups: 'Search matchups', categories: 'Categories',
  empty: 'No published matchups found.', breadcrumbs: 'Breadcrumbs', poll: 'Community poll',
  scheduledClose: 'Scheduled close', compare: 'Compare the candidates', languages: 'Languages',
  total: 'total votes', noVotes: 'No votes recorded yet.', matchup: 'Matchup',
  votingSoon: 'Voting opens in a future release.', share: 'Share matchup', copied: 'Matchup link copied.',
  terms: 'Lok Sabha terms through 2024',
}

const hindi: typeof english = {
  skip: 'मुख्य सामग्री पर जाएँ', brand: 'वोटिंग डेस्क', navigation: 'मुख्य', matchups: 'मुकाबले', signIn: 'साइन इन',
  account: 'मेरा खाता', tagline: 'स्वतंत्र जनमत सर्वेक्षण', pulse: 'जनता की नब्ज़', country: 'भारत की',
  desk: 'वोटिंग डेस्क', lead: 'भारत में चर्चा में रहे मुकाबलों को देखें और जानें कि जनता क्या सोचती है।',
  explore: 'खोजें', featured: 'प्रमुख मुकाबला', openFeatured: 'प्रमुख मुकाबला देखें', details: 'मुकाबले का विवरण',
  browse: 'मुकाबले देखें', search: 'खोजें', searchMatchups: 'मुकाबले खोजें', categories: 'श्रेणियाँ',
  empty: 'कोई प्रकाशित मुकाबला नहीं मिला।', breadcrumbs: 'नेविगेशन पथ', poll: 'जनमत सर्वेक्षण',
  scheduledClose: 'समापन समय', compare: 'उम्मीदवारों की तुलना', languages: 'भाषाएँ',
  total: 'कुल मत', noVotes: 'अभी कोई मत दर्ज नहीं है।', matchup: 'मुकाबला',
  votingSoon: 'मतदान आगामी संस्करण में खुलेगा।', share: 'मुकाबला साझा करें', copied: 'मुकाबले का लिंक कॉपी हुआ।',
  terms: '2024 तक लोकसभा के कार्यकाल',
}

export function deskCopy(code: string) {
  return code.toLowerCase().split('-')[0] === 'hi' ? hindi : english
}

export type DeskCopy = ReturnType<typeof deskCopy>
const segment = encodeURIComponent
export const homePath = (locale: string) => '/' + segment(locale)
export const categoryPath = (locale: string, category: string) => homePath(locale) + '/' + segment(category)
export const matchupPath = (locale: string, category: string, matchup: string) =>
  categoryPath(locale, category) + '/' + segment(matchup)
