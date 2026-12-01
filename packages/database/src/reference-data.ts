const states = [
  ['AP', 'Andhra Pradesh'], ['AR', 'Arunachal Pradesh'], ['AS', 'Assam'], ['BR', 'Bihar'],
  ['CG', 'Chhattisgarh'], ['GA', 'Goa'], ['GJ', 'Gujarat'], ['HR', 'Haryana'],
  ['HP', 'Himachal Pradesh'], ['JH', 'Jharkhand'], ['KA', 'Karnataka'], ['KL', 'Kerala'],
  ['MP', 'Madhya Pradesh'], ['MH', 'Maharashtra'], ['MN', 'Manipur'], ['ML', 'Meghalaya'],
  ['MZ', 'Mizoram'], ['NL', 'Nagaland'], ['OD', 'Odisha'], ['PB', 'Punjab'],
  ['RJ', 'Rajasthan'], ['SK', 'Sikkim'], ['TN', 'Tamil Nadu'], ['TS', 'Telangana'],
  ['TR', 'Tripura'], ['UP', 'Uttar Pradesh'], ['UK', 'Uttarakhand'], ['WB', 'West Bengal'],
] as const

const territories = [
  ['AN', 'Andaman and Nicobar Islands'], ['CH', 'Chandigarh'],
  ['DH', 'Dadra and Nagar Haveli and Daman and Diu'], ['DL', 'National Capital Territory of Delhi'],
  ['JK', 'Jammu and Kashmir'], ['LA', 'Ladakh'], ['LD', 'Lakshadweep'], ['PY', 'Puducherry'],
] as const

export const indianStateData = [
  ...states.map(([code, name]) => ({ code, name, type: 'STATE' as const, isSelectableByVoter: true })),
  ...territories.map(([code, name]) => ({ code, name, type: 'UT' as const, isSelectableByVoter: true })),
  { code: 'UNSPEC', name: 'Unspecified', type: 'OTHER' as const, isSelectableByVoter: false },
]

export const initialLanguages = [
  ['en', 'English', 'English', 'ltr'],
  ['hi', 'Hindi', 'हिन्दी', 'ltr'],
  ['bn', 'Bengali', 'বাংলা', 'ltr'],
  ['ta', 'Tamil', 'தமிழ்', 'ltr'],
  ['te', 'Telugu', 'తెలుగు', 'ltr'],
  ['mr', 'Marathi', 'मराठी', 'ltr'],
  ['gu', 'Gujarati', 'ગુજરાતી', 'ltr'],
  ['kn', 'Kannada', 'ಕನ್ನಡ', 'ltr'],
  ['ml', 'Malayalam', 'മലയാളം', 'ltr'],
  ['ar', 'Arabic', 'العربية', 'rtl'],
] as const
