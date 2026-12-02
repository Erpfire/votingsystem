import { ar } from './locales/ar'
import { bn } from './locales/bn'
import { gu } from './locales/gu'
import { kn } from './locales/kn'
import { ml } from './locales/ml'
import { mr } from './locales/mr'
import { ta } from './locales/ta'
import { te } from './locales/te'

export type Locale = { code: string; direction: 'ltr' | 'rtl' }

const english = {
  skip: 'Skip to content', brand: 'Voting Desk', navigation: 'Main', matchups: 'Matchups', signIn: 'Sign in',
  account: 'My account', tagline: 'Independent polls on Indian politics', pulse: 'The public pulse', country: 'India’s',
  desk: 'Political Voting Desk', lead: 'Compare Indian leaders and election choices. Cast a vote and follow live results by state.',
  explore: 'Explore', featured: 'Featured matchup', openFeatured: 'View featured matchup', details: 'Matchup details',
  browse: 'Browse matchups', search: 'Search', searchMatchups: 'Search matchups', categories: 'Categories',
  empty: 'No published matchups found.', breadcrumbs: 'Breadcrumbs', poll: 'Political community poll',
  voteFailed: 'Could not record your vote. Try again.', saveStateFailed: 'Your preferred state could not be saved.',
  heroAlt: 'An ink-marked voter’s finger with the Indian flag', pollAlt: 'Residents queueing outside an Indian polling hall',
  scheduledClose: 'Scheduled close', compare: 'Compare the candidates', languages: 'Languages',
  total: 'total votes', noVotes: 'No votes recorded yet.', matchup: 'Matchup',
  share: 'Share matchup', copied: 'Matchup link copied.',
  terms: 'Lok Sabha terms through 2024', voteFor: 'Vote for {name}', castVote: 'Cast vote', cancel: 'Cancel',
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
  account: 'मेरा खाता', tagline: 'भारतीय राजनीति पर स्वतंत्र जनमत सर्वेक्षण', pulse: 'जनता की नब्ज़', country: 'भारत की',
  desk: 'राजनीतिक वोटिंग डेस्क', lead: 'भारतीय नेताओं और चुनावी विकल्पों की तुलना करें। मत दें और राज्यवार लाइव नतीजे देखें।',
  explore: 'खोजें', featured: 'प्रमुख मुकाबला', openFeatured: 'प्रमुख मुकाबला देखें', details: 'मुकाबले का विवरण',
  browse: 'मुकाबले देखें', search: 'खोजें', searchMatchups: 'मुकाबले खोजें', categories: 'श्रेणियाँ',
  empty: 'कोई प्रकाशित मुकाबला नहीं मिला।', breadcrumbs: 'नेविगेशन पथ', poll: 'राजनीतिक जनमत सर्वेक्षण',
  voteFailed: 'मत दर्ज नहीं हो सका। फिर से कोशिश करें।', saveStateFailed: 'पसंदीदा राज्य सहेजा नहीं गया।',
  heroAlt: 'भारतीय तिरंगे के साथ मतदाता की स्याही लगी उंगली', pollAlt: 'भारतीय मतदान केंद्र के बाहर कतार में खड़े लोग',
  scheduledClose: 'समापन समय', compare: 'उम्मीदवारों की तुलना', languages: 'भाषाएँ',
  total: 'कुल मत', noVotes: 'अभी कोई मत दर्ज नहीं है।', matchup: 'मुकाबला',
  share: 'मुकाबला साझा करें', copied: 'मुकाबले का लिंक कॉपी हुआ।',
  terms: '2024 तक लोकसभा के कार्यकाल', voteFor: '{name} को मत दें', castVote: 'मत दर्ज करें', cancel: 'रद्द करें',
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

const segment = encodeURIComponent
export const homePath = (locale: string) => '/' + segment(locale)
export const categoryPath = (locale: string, category: string) => homePath(locale) + '/' + segment(category)
export const matchupPath = (locale: string, category: string, matchup: string) =>
  categoryPath(locale, category) + '/' + segment(matchup)

const builderEnglish = {
  title: 'Build a matchup', intro: 'Pick two political figures or election options. Existing matchups open directly. New ideas go to the desk for approval.',
  first: 'First contestant', second: 'Second contestant', choose: 'Select', random: 'Random pair',
  existing: 'Open existing poll', category: 'Category', chooseCategory: 'Choose a category', description: 'Why compare them? (optional)',
  submit: 'Submit for review', signIn: 'Sign in to suggest this matchup', queued: 'Your matchup is awaiting review.',
  failed: 'Could not submit the matchup. Try again.', yours: 'Your suggestions',
  statuses: { PENDING: 'Awaiting review', APPROVED: 'Approved', REJECTED: 'Declined' },
  suggestion: 'Suggested by', unavailable: 'Unavailable contestant',
  roster: 'Contestant roster', all: 'All', emptyRoster: 'No contestants in this category.',
}

const builderHindi: typeof builderEnglish = {
  title: 'मुकाबला बनाएँ', intro: 'दो राजनीतिक हस्तियाँ या चुनावी विकल्प चुनें। मौजूदा मुकाबले पर सीधे जाएँ। नए सुझाव डेस्क की मंज़ूरी के बाद प्रकाशित होंगे।',
  first: 'पहला उम्मीदवार', second: 'दूसरा उम्मीदवार', choose: 'चुनें', random: 'यादृच्छिक जोड़ी',
  existing: 'मौजूदा मतदान खोलें', category: 'श्रेणी', chooseCategory: 'श्रेणी चुनें', description: 'इनकी तुलना क्यों करें? (वैकल्पिक)',
  submit: 'समीक्षा के लिए भेजें', signIn: 'सुझाव देने के लिए साइन इन करें', queued: 'आपका मुकाबला समीक्षा की प्रतीक्षा में है।',
  failed: 'मुकाबला भेजा नहीं जा सका। फिर से कोशिश करें।', yours: 'आपके सुझाव',
  statuses: { PENDING: 'समीक्षा की प्रतीक्षा में', APPROVED: 'मंज़ूर', REJECTED: 'अस्वीकृत' },
  suggestion: 'सुझाव देने वाले', unavailable: 'उम्मीदवार उपलब्ध नहीं है',
  roster: 'उम्मीदवार सूची', all: 'सभी', emptyRoster: 'इस श्रेणी में कोई उम्मीदवार नहीं है।',
}


const dailyEnglish = {
  progress: '{count} of {total} voted', picks: 'My picks', voted: 'Voted', complete: 'You finished today’s lineup',
  invite: 'Send today’s matchups to a friend or vote in more polls.', challenge: 'Challenge a friend', keepVoting: 'Keep voting',
  remind: 'Set an email reminder', next: 'Next in today’s lineup', back: 'Back to today’s lineup',
  history: 'Your voting history', empty: 'Vote in a matchup to start your history.',
  accuracy: 'Prediction accuracy', correct: 'Correct', incorrect: 'Incorrect', pending: 'Pending',
  settled: 'correct picks out of', decided: 'finished picks', vote: 'Your pick', awaiting: 'Accuracy will appear after a poll you voted in closes.',
}

const dailyHindi: typeof dailyEnglish = {
  progress: '{total} में से {count} में मतदान किया', picks: 'मेरी पसंद', voted: 'मत दिया', complete: 'आज के सभी मुकाबलों में मतदान हो गया',
  invite: 'आज के मुकाबले किसी दोस्त को भेजें या अन्य मतदान देखें।', challenge: 'दोस्त को चुनौती दें', keepVoting: 'और मतदान करें',
  remind: 'ईमेल रिमाइंडर लगाएँ', next: 'आज का अगला मुकाबला', back: 'आज के मुकाबलों पर लौटें',
  history: 'आपके मतदान का इतिहास', empty: 'इतिहास शुरू करने के लिए किसी मुकाबले में मत दें।',
  accuracy: 'अनुमान की सटीकता', correct: 'सही', incorrect: 'गलत', pending: 'लंबित',
  settled: 'सही अनुमान, कुल', decided: 'समाप्त मुकाबले', vote: 'आपकी पसंद', awaiting: 'जिस मुकाबले में आपने मतदान किया है उसके बंद होने के बाद सटीकता दिखेगी।',
}


const reminderEnglish = {
  enable: 'Remind me tomorrow', disable: 'Turn off browser reminders',
  on: 'Browser reminders are on for this device.', off: 'Browser reminders are off.',
  denied: 'Allow notifications for this site in your browser settings to receive reminders.',
  unavailable: 'Browser reminders are unavailable here. On iPhone, add Voting Desk to your Home Screen and open it there.',
  failed: 'Could not update browser reminders. Try again.',
}
const reminderHindi: typeof reminderEnglish = {
  enable: 'कल याद दिलाएँ', disable: 'ब्राउज़र रिमाइंडर बंद करें',
  on: 'इस डिवाइस पर ब्राउज़र रिमाइंडर चालू हैं।', off: 'ब्राउज़र रिमाइंडर बंद हैं।',
  denied: 'रिमाइंडर के लिए ब्राउज़र सेटिंग में इस साइट की सूचनाएँ मंज़ूर करें।',
  unavailable: 'यहाँ ब्राउज़र रिमाइंडर उपलब्ध नहीं हैं। iPhone पर वोटिंग डेस्क को होम स्क्रीन में जोड़ें और वहाँ से खोलें।',
  failed: 'ब्राउज़र रिमाइंडर बदले नहीं जा सके। फिर से कोशिश करें।',
}


export type DeskCopy = typeof english
export type BuilderCopy = typeof builderEnglish
export type PublicMessages = {
  desk: DeskCopy
  builder: BuilderCopy
  daily: typeof dailyEnglish
  reminder: typeof reminderEnglish
}

const base: PublicMessages = { desk: english, builder: builderEnglish, daily: dailyEnglish, reminder: reminderEnglish }
// These are compiled interface dictionaries. The database decides which locale URLs are enabled.
const dictionaries: Readonly<Record<string, PublicMessages>> = {
  en: base, hi: { desk: hindi, builder: builderHindi, daily: dailyHindi, reminder: reminderHindi },
  ar, bn, gu, kn, ml, mr, ta, te,
}

function messages(code: string) {
  const tag = code.toLowerCase()
  return Object.hasOwn(dictionaries, tag) ? dictionaries[tag]
    : dictionaries[tag.split('-')[0]] ?? base
}

export const deskCopy = (code: string) => messages(code).desk
export const builderCopy = (code: string) => messages(code).builder
export const dailyCopy = (code: string) => messages(code).daily
export const reminderCopy = (code: string) => messages(code).reminder

export { stateName } from './indian-state-names'
export { discussionCopy } from './discussion'
