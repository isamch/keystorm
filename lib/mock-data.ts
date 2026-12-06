import type {
  GauntletMeta,
  LangMeta,
  LeaderRow,
  LeagueRow,
  Me,
  Opponent,
  RecentRun,
  RivalRow,
  RunStats,
} from './types'

export const LANGS: LangMeta[] = [
  { id: 'en', label: 'English', native: 'EN', dir: 'ltr' },
  { id: 'ar', label: 'Arabic', native: 'عربي', dir: 'rtl' },
  { id: 'fr', label: 'French', native: 'FR', dir: 'ltr' },
  { id: 'arabizi', label: 'Darija · Arabizi', native: '3arbizi', dir: 'ltr' },
  { id: 'es', label: 'Spanish', native: 'ES', dir: 'ltr' },
  { id: 'zgh', label: 'Tamazight · Latin', native: 'Tamazight', dir: 'ltr' },
]

export const GAUNTLET: GauntletMeta = {
  number: 142,
  weekday: 'Monday',
  kind: 'Common words',
  unlocksIn: '7h 42m',
  playersToday: 18_204,
}

export const DAILY_TEXTS = {
  en: 'the storm does not ask if you are ready. it arrives, it moves fast, and it rewards the hands that stay calm and the eyes that stay on the next word, not the last one.',
  ar: 'لا تنظر إلى يديك. انظر إلى الكلمة التالية، ودع أصابعك تجد طريقها وحدها. السرعة تأتي من الهدوء، والهدوء يأتي من التكرار كل يوم.',
  fr: 'le clavier est un terrain de jeu. chaque matin, le monde entier tape le même texte, et chacun découvre enfin où il en est vraiment.',
  arabizi: 'sbah lkhir! lyouma ghadi nchoufo chkoun li kayktab b zerba. 3endek ghir chi tlatin tanya, 7a9i9a, ma tchoufch f yeddik.',
  es: 'el teclado es un campo de juego. cada dia, el mundo entero escribe el mismo texto, y cada uno descubre donde esta de verdad.',
  zgh: 'aselkim d uzeta n wurar. yal ass, amadal merra yettaru adris i kif-kif, w yal yiwen yaf-d anda yella s tidet.',
}

export const DUEL_TEXT =
  'keep your wrists low and your shoulders loose. speed is not a sprint you force, it is a rhythm you find, and the rhythm only shows up when you stop fighting the keys.'

export const ME: Me = {
  handle: 'isam',
  name: 'Isam B.',
  country: 'MA',
  flag: 'MA',
  rating: 1684,
  division: 'Diamond III',
  streak: 12,
  bestWpm: 118,
  medianWpm: 94,
  accuracy: 97.1,
  season: { name: 'Season 1 · Monsoon', week: 3, weeks: 8, daysLeft: 37, wins: 41, losses: 27 },
  globalRank: 2318,
  countryRank: 148,
}

export const DEMO_WALLET = { diamonds: 248, sparks: 1_240 }

export const OPPONENTS: { human: Opponent; bot: Opponent } = {
  human: { handle: 'amine.k', flag: 'MA', rating: 1702, division: 'Diamond II', wpm: 96, isBot: false, rated: false },
  bot: { handle: 'Ghost (bot)', flag: 'BOT', rating: 1684, division: '94% of your speed', wpm: 88, isBot: true, rated: false },
}

export const LEADERBOARD: LeaderRow[] = [
  { rank: 1, handle: 'vhex', flag: 'US', lang: 'en', division: 'Grandmaster', rating: 2841, bestWpm: 231, accuracy: 99.2, races: 1840, trend: 0 },
  { rank: 2, handle: 'sara.typs', flag: 'EG', lang: 'ar', division: 'Grandmaster', rating: 2796, bestWpm: 219, accuracy: 98.8, races: 2210, trend: 1 },
  { rank: 3, handle: 'kaito_', flag: 'JP', lang: 'en', division: 'Grandmaster', rating: 2788, bestWpm: 224, accuracy: 98.1, races: 1302, trend: -1 },
  { rank: 4, handle: 'youness', flag: 'MA', lang: 'ar', division: 'Grandmaster', rating: 2731, bestWpm: 208, accuracy: 99.0, races: 960, trend: 3 },
  { rank: 5, handle: 'lune', flag: 'FR', lang: 'fr', division: 'Grandmaster', rating: 2702, bestWpm: 211, accuracy: 97.9, races: 1488, trend: -2 },
  { rank: 6, handle: 'abdo.rush', flag: 'SA', lang: 'ar', division: 'Grandmaster', rating: 2688, bestWpm: 197, accuracy: 98.6, races: 803, trend: 0 },
  { rank: 7, handle: 'mxl', flag: 'DE', lang: 'en', division: 'Grandmaster', rating: 2674, bestWpm: 205, accuracy: 97.4, races: 2675, trend: 1 },
  { rank: 8, handle: 'nour', flag: 'JO', lang: 'ar', division: 'Grandmaster', rating: 2659, bestWpm: 192, accuracy: 99.4, races: 611, trend: 4 },
  { rank: 9, handle: 'thock.dz', flag: 'DZ', lang: 'arabizi', division: 'Grandmaster', rating: 2641, bestWpm: 199, accuracy: 98.0, races: 1129, trend: -1 },
  { rank: 10, handle: 'priya', flag: 'IN', lang: 'en', division: 'Grandmaster', rating: 2630, bestWpm: 201, accuracy: 97.7, races: 1904, trend: 0 },
  { rank: 11, handle: 'oliver.w', flag: 'GB', lang: 'en', division: 'Grandmaster', rating: 2612, bestWpm: 194, accuracy: 98.3, races: 744, trend: 2 },
  { rank: 12, handle: 'hiba', flag: 'TN', lang: 'ar', division: 'Grandmaster', rating: 2598, bestWpm: 186, accuracy: 99.1, races: 520, trend: 5 },
  { rank: 13, handle: 'drari', flag: 'MA', lang: 'arabizi', division: 'Master', rating: 2584, bestWpm: 191, accuracy: 98.2, races: 688, trend: 2 },
  { rank: 14, handle: 'khalil', flag: 'MA', lang: 'arabizi', division: 'Master', rating: 2561, bestWpm: 188, accuracy: 97.6, races: 834, trend: -1 },
  { rank: 15, handle: 'zineb', flag: 'MA', lang: 'arabizi', division: 'Master', rating: 2540, bestWpm: 184, accuracy: 98.9, races: 507, trend: 3 },
  { rank: 16, handle: 'tariq', flag: 'MA', lang: 'arabizi', division: 'Master', rating: 2518, bestWpm: 181, accuracy: 97.3, races: 921, trend: 0 },
  { rank: 17, handle: 'safaa', flag: 'MA', lang: 'ar', division: 'Master', rating: 2496, bestWpm: 178, accuracy: 98.5, races: 610, trend: 1 },
  { rank: 18, handle: 'anass', flag: 'MA', lang: 'ar', division: 'Master', rating: 2472, bestWpm: 176, accuracy: 97.8, races: 742, trend: -2 },
]

export const LEAGUE: LeagueRow[] = [
  { pos: 1, handle: 'reda.m', flag: 'MA', points: 412 },
  { pos: 2, handle: 'isam', flag: 'MA', points: 388, me: true },
  { pos: 3, handle: 'chloe', flag: 'FR', points: 371 },
  { pos: 4, handle: 'omar_t', flag: 'EG', points: 352 },
  { pos: 5, handle: 'jin', flag: 'KR', points: 340 },
  { pos: 6, handle: 'amine.k', flag: 'MA', points: 331 },
  { pos: 7, handle: 'lea.p', flag: 'BE', points: 318 },
  { pos: 26, handle: 'faris', flag: 'AE', points: 141 },
  { pos: 27, handle: 'noah', flag: 'CA', points: 133 },
  { pos: 28, handle: 'mehdi', flag: 'DZ', points: 120 },
]

export const RIVALS: RivalRow[] = [
  { handle: 'amine.k', flag: 'MA', rating: 1688, gap: 4, record: '7–6' },
  { handle: 'salma', flag: 'MA', rating: 1671, gap: -13, record: '3–5' },
  { handle: 'yassir', flag: 'MA', rating: 1712, gap: 28, record: '2–4' },
]

export const WEEKLY_WPM = [71, 73, 72, 76, 79, 78, 82, 84, 83, 87, 90, 91, 94, 94]
export const WEEKLY_ACC = [94.2, 94.8, 95.0, 95.1, 95.9, 96.0, 96.2, 96.4, 96.1, 96.8, 97.0, 96.9, 97.1, 97.1]

export const RECENT_RUNS: RecentRun[] = [
  { id: 'r1', mode: 'Ranked duel', vs: 'amine.k', result: 'W', wpm: 97, acc: 97.8, delta: 14, when: '12 min ago' },
  { id: 'r2', mode: 'Daily #141', vs: null, result: 'Top 6%', wpm: 92, acc: 98.4, delta: null, when: 'Yesterday' },
  { id: 'r3', mode: 'Ranked duel', vs: 'chloe', result: 'L', wpm: 89, acc: 95.2, delta: -11, when: 'Yesterday' },
  { id: 'r4', mode: 'Ranked duel', vs: 'omar_t', result: 'W', wpm: 101, acc: 97.0, delta: 9, when: '2 days ago' },
  { id: 'r5', mode: 'Free play · Arabic', vs: null, result: '312 CPM', wpm: 62, acc: 96.1, delta: null, when: '3 days ago' },
]

export const BIGRAMS_SLOW = [
  { pair: 'th', ms: 182, global: 121 },
  { pair: 'ou', ms: 168, global: 118 },
  { pair: 'ea', ms: 161, global: 124 },
  { pair: 'ي→ة', ms: 240, global: 171 },
  { pair: 'br', ms: 154, global: 132 },
]

export const BIGRAMS_ERR = [
  { pair: 'ie', rate: 8.4 },
  { pair: 'أ / ا', rate: 7.1 },
  { pair: 'rt', rate: 5.6 },
  { pair: 'nm', rate: 4.9 },
  { pair: 'ld', rate: 4.2 },
]

export const ERROR_TAXONOMY = [
  { kind: 'Substitutions', count: 4 },
  { kind: 'Omissions', count: 1 },
  { kind: 'Transpositions', count: 2 },
  { kind: 'Fixed after 2+ chars', count: 1, note: '≈1.2s lost' },
]

/** Per-key median latency (ms) relative to your own baseline (1 = average). */
export const KEY_HEAT: Record<string, number> = {
  q: 1.3, w: 0.9, e: 0.8, r: 1.1, t: 1.4, y: 1.2, u: 1.0, i: 0.9, o: 1.1, p: 1.5,
  a: 0.8, s: 0.8, d: 0.9, f: 0.7, g: 1.2, h: 1.5, j: 0.8, k: 1.0, l: 0.9,
  z: 1.6, x: 1.4, c: 1.1, v: 1.2, b: 1.6, n: 0.9, m: 1.0,
}

/** Fallback run used when someone opens the result page directly. */
export const SAMPLE_DAILY_RUN: RunStats = {
  wpm: 87,
  netCpm: 435,
  rawCpm: 448,
  accuracy: 97.4,
  consistency: 82,
  seconds: 31.2,
  grid: [true, true, true, true, true, true, true, true, false, false],
}
