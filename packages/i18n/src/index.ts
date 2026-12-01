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
  share: 'Share matchup', copied: 'Matchup link copied.',
  terms: 'Lok Sabha terms through 2024', voteFor: 'Vote for', castVote: 'Cast vote', cancel: 'Cancel',
  chooseState: 'Choose your state or union territory', state: 'State or union territory',
  voterCheck: 'Voter check', voterCheckPending: 'Complete the voter check first.', recorded: 'Your vote was recorded.',
  pick: 'Your pick', changeState: 'Change state', pending: 'Saving vote…', closed: 'Voting is closed.',
  scheduled: 'Voting has not opened yet.', paused: 'Voting is paused.', stateResults: 'Votes by state',
  noStateResults: 'State totals will appear as votes are cast.', stateTotal: 'votes', sharePick: 'Share your pick',
  sessionFailure: 'Could not start voting. Try again.', retry: 'Try again.', signInVote: 'Sign in to vote',
  captchaUnavailable: 'Guest verification is unavailable. Sign in to vote.',
  keepState: 'Use this state for future votes', next: 'Next matchup', related: 'More matchups',
  liveResults: 'Live results', open: 'Voting open', friendPick: 'Friend’s pick', today: 'Today’s matchups', overview: 'Public results', daysLeft: 'days', closeCountdown: 'Time until voting closes',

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
  share: 'मुकाबला साझा करें', copied: 'मुकाबले का लिंक कॉपी हुआ।',
  terms: '2024 तक लोकसभा के कार्यकाल', voteFor: 'मत दें', castVote: 'मत दर्ज करें', cancel: 'रद्द करें',
  chooseState: 'अपना राज्य या केंद्र शासित प्रदेश चुनें', state: 'राज्य या केंद्र शासित प्रदेश',
  voterCheck: 'मतदाता जाँच', voterCheckPending: 'पहले मतदाता जाँच पूरी करें।', recorded: 'आपका मत दर्ज हो गया है।',
  pick: 'आपकी पसंद', changeState: 'राज्य बदलें', pending: 'मत दर्ज हो रहा है…', closed: 'मतदान बंद है।',
  scheduled: 'मतदान अभी शुरू नहीं हुआ है।', paused: 'मतदान रुका हुआ है।', stateResults: 'राज्यवार मत',
  noStateResults: 'मत दर्ज होने पर राज्यवार कुल यहाँ दिखेंगे।', stateTotal: 'मत', sharePick: 'अपनी पसंद साझा करें',
  sessionFailure: 'मतदान शुरू नहीं हो सका। फिर से कोशिश करें।', retry: 'फिर कोशिश करें।', signInVote: 'मत देने के लिए साइन इन करें',
  captchaUnavailable: 'अतिथि जाँच उपलब्ध नहीं है। मत देने के लिए साइन इन करें।',
  keepState: 'आगे के मतदान के लिए यह राज्य रखें', next: 'अगला मुकाबला', related: 'अन्य मुकाबले',
  liveResults: 'लाइव परिणाम', open: 'मतदान जारी', friendPick: 'दोस्त की पसंद', today: 'आज के मुकाबले', overview: 'सार्वजनिक परिणाम', daysLeft: 'दिन', closeCountdown: 'मतदान बंद होने तक',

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
