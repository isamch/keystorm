import { EXTRA_BLOG_POSTS } from './blog-extra'

export type BlogBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'quote'; text: string; cite?: string }

export type BlogPost = {
  slug: string
  title: string
  description: string
  excerpt: string
  category: string
  date: string
  updated: string
  readingTime: number
  author: string
  keywords: string[]
  cover: string
  blocks: BlogBlock[]
}

const CORE_BLOG_POSTS: BlogPost[] = [
  {
    slug: 'how-to-type-faster-without-losing-accuracy',
    title: 'How to type faster without losing accuracy',
    description:
      'A practical guide to building typing speed the right way: rhythm, accuracy, weak-key drills, and why racing the clock too early slows you down.',
    excerpt:
      'Speed is a result, not a command. Here is the practice loop that actually moves your WPM — without turning every race into a typo contest.',
    category: 'Practice',
    date: '2026-11-08',
    updated: '2026-11-10',
    readingTime: 8,
    author: 'Isam',
    keywords: [
      'how to type faster',
      'typing speed',
      'typing accuracy',
      'typing practice',
      'improve wpm',
    ],
    cover: '/modes/duel.svg',
    blocks: [
      {
        type: 'paragraph',
        text: 'Most people try to type faster by telling their hands to move faster. That works for a few seconds, then accuracy collapses, corrections pile up, and the final speed is lower than before. The better approach is less dramatic: build a rhythm, protect accuracy, and make the awkward keys feel ordinary.',
      },
      {
        type: 'heading',
        text: '1. Treat accuracy as the speed limit',
      },
      {
        type: 'paragraph',
        text: 'A typo costs more than the time it takes to press the wrong key. You have to notice it, backspace, and rebuild the rhythm. If your accuracy is below roughly 96%, your fastest route to a higher score is usually accuracy practice, not more speed pressure.',
      },
      {
        type: 'list',
        items: [
          'Aim for clean runs at a pace that feels almost boring.',
          'Slow down on the first line, then settle into a repeatable rhythm.',
          'Never chase a personal best after two messy runs in a row.',
        ],
      },
      {
        type: 'heading',
        text: '2. Read one word ahead',
      },
      {
        type: 'paragraph',
        text: 'Fast typists do not look at the key they are pressing. Their eyes stay a word or two ahead while their hands handle the current word. This gives the brain time to prepare tricky letter pairs before the fingers arrive.',
      },
      {
        type: 'quote',
        text: 'If you are looking at the letter you are typing, you are already late.',
      },
      {
        type: 'heading',
        text: '3. Find the two or three pairs that cost you time',
      },
      {
        type: 'paragraph',
        text: 'You do not need to drill the whole keyboard. Most people lose time on a small set of transitions: a same-finger reach, an awkward vowel pair, a letter next to the edge of the keyboard. Isolate those pairs in a short drill, then return to normal text.',
      },
      {
        type: 'list',
        items: [
          'Pick three slow bigrams, not thirty.',
          'Drill for 60–90 seconds, then stop.',
          'Return to a real race and see whether the fix survives pressure.',
        ],
      },
      {
        type: 'heading',
        text: '4. Use a timer, but not as a punishment',
      },
      {
        type: 'paragraph',
        text: 'Short timed runs are useful because they force decisions. A 30-second run teaches you to start cleanly; a 60-second run teaches pacing; a 120-second run exposes endurance problems. Rotate between them instead of repeating the same duration forever.',
      },
      {
        type: 'heading',
        text: '5. Practise tired, but not sloppy',
      },
      {
        type: 'paragraph',
        text: 'Real races happen when you are nervous, not when you are fresh. A little fatigue practice helps, but it should not become permission to mash keys. Stop a session when your accuracy falls below your own baseline by more than two percentage points.',
      },
      {
        type: 'heading',
        text: 'The weekly loop',
      },
      {
        type: 'list',
        items: [
          'Two short accuracy sets.',
          'One weak-key drill from yesterday’s worst transitions.',
          'Two or three timed races at a controlled pace.',
          'One longer run to test whether the rhythm holds.',
        ],
      },
      {
        type: 'paragraph',
        text: 'Do this for two weeks and compare medians, not single bests. A higher median means the skill is becoming yours. A lucky outlier means very little.',
      },
    ],
  },
  {
    slug: 'best-typing-games-2026',
    title: 'The best typing games in 2026 (and what each one is actually for)',
    description:
      'A practical comparison of the best typing games and typing practice sites in 2026, from competitive races to calm solo drills and Arabic-first practice.',
    excerpt:
      'Typing games are not all trying to do the same job. Here is how to choose between competition, daily habits, drills, and story-driven typing.',
    category: 'Games',
    date: '2026-11-06',
    updated: '2026-11-10',
    readingTime: 7,
    author: 'Isam',
    keywords: [
      'best typing games 2026',
      'typing games',
      'typing race',
      'typing practice sites',
      'competitive typing',
    ],
    cover: '/modes/battle-royale.svg',
    blocks: [
      {
        type: 'paragraph',
        text: 'The typing game category looks crowded until you ask what you want from a session. Some products are built for a one-minute competitive rush. Some are built for a calm ten-minute drill. Others are built for children, classrooms, or narrative exploration. The “best” one depends on the job.',
      },
      {
        type: 'heading',
        text: 'For live competition: a race, not a test',
      },
      {
        type: 'paragraph',
        text: 'A good competitive typing game makes the opponent visible without turning the screen into a dashboard. You need the text, your progress, and a clean sense of who is ahead. Anything else is decoration during a race.',
      },
      {
        type: 'list',
        items: [
          'Choose a game with short races and an unranked mode.',
          'Check whether the same text is used for every player.',
          'Prefer a result screen that explains the loss, not just the score.',
        ],
      },
      {
        type: 'heading',
        text: 'For a daily habit: one text, one score, one reason to return',
      },
      {
        type: 'paragraph',
        text: 'Daily modes work because the decision is removed. You do not choose a text, tune a timer, or find an opponent. You show up, type the same passage as everyone else, and compare. That constraint is the feature.',
      },
      {
        type: 'heading',
        text: 'For real improvement: drills that fit in 90 seconds',
      },
      {
        type: 'paragraph',
        text: 'A drill should be short enough to repeat and specific enough to measure. “Practise more” is not a drill. “These three letter pairs cost you 40 milliseconds each” is a drill.',
      },
      {
        type: 'quote',
        text: 'The best practice tool is the one that tells you what to do next, not the one with the longest settings menu.',
      },
      {
        type: 'heading',
        text: 'For Arabic and multilingual typists: check the engine first',
      },
      {
        type: 'paragraph',
        text: 'Many typing sites are English-first with other languages added later. That often shows up in small places: right-to-left layout, Arabic punctuation, diacritics, and how errors are counted. If Arabic is part of your day, test the engine before you commit to a routine.',
      },
      {
        type: 'heading',
        text: 'A simple way to choose',
      },
      {
        type: 'list',
        items: [
          'Want adrenaline? Pick a short live race.',
          'Want consistency? Pick a daily challenge.',
          'Want measurable improvement? Pick a tool with drills and stats.',
          'Want to switch off? Pick a calm solo mode or a story game.',
        ],
      },
      {
        type: 'paragraph',
        text: 'The mistake is expecting one product to be all four. Use the right tool for the session you are actually having.',
      },
    ],
  },
  {
    slug: 'arabic-typing-practice-guide',
    title: 'Arabic typing practice: a practical guide for faster, cleaner runs',
    description:
      'How to practise Arabic typing with the right layout, punctuation, and drill habits — including why grapheme-aware scoring matters for Arabic text.',
    excerpt:
      'Arabic typing is not English with a different alphabet. Layout, punctuation, and direction all change the practice loop. Here is how to train it properly.',
    category: 'Arabic',
    date: '2026-11-04',
    updated: '2026-11-10',
    readingTime: 9,
    author: 'Isam',
    keywords: [
      'Arabic typing practice',
      'Arabic keyboard',
      'typing in Arabic',
      'Arabic typing speed',
      'RTL typing',
    ],
    cover: '/modes/daily.svg',
    blocks: [
      {
        type: 'paragraph',
        text: 'Arabic typing practice often gets treated as an afterthought: take an English typing test, swap the text, and hope the layout behaves. In practice, Arabic asks different questions about direction, punctuation, and the way letters join. A useful practice routine should account for that.',
      },
      {
        type: 'heading',
        text: '1. Start with the layout you actually use',
      },
      {
        type: 'paragraph',
        text: 'There is no single Arabic keyboard habit. Some typists use an Arabic layout, some use a phonetic transliteration layout, and some switch between Arabic and Latin all day. Pick one layout for a practice block and stay with it long enough to build automatic movement.',
      },
      {
        type: 'list',
        items: [
          'Do not switch layouts in the middle of a timed run.',
          'Learn where the Arabic comma, question mark, and hamza live.',
          'Practise the letters your layout pushes to awkward corners.',
        ],
      },
      {
        type: 'heading',
        text: '2. Read right-to-left, not word-by-word from the left',
      },
      {
        type: 'paragraph',
        text: 'The eye has to lead the hand. In Arabic, that means tracking the next word to the left while the current word is still being typed. If you read the sentence in the wrong direction, you will constantly arrive late to the next word.',
      },
      {
        type: 'heading',
        text: '3. Treat joining letters as transitions, not isolated keys',
      },
      {
        type: 'paragraph',
        text: 'Arabic letters change shape depending on position. For typing practice, the useful unit is the transition between letters, not the key in isolation. Drill short words and common pairs so the hand learns the movement without stopping to name each letter.',
      },
      {
        type: 'quote',
        text: 'A good Arabic drill sounds like a rhythm, not a list of alphabet letters.',
      },
      {
        type: 'heading',
        text: '4. Protect accuracy on punctuation',
      },
      {
        type: 'paragraph',
        text: 'Punctuation is where many otherwise fast Arabic runs fall apart. The Arabic comma, the question mark, and mixed Latin/Arabic names all create hesitation. Include punctuation-heavy passages in your practice instead of only clean prose.',
      },
      {
        type: 'heading',
        text: '5. Use grapheme-aware scoring',
      },
      {
        type: 'paragraph',
        text: 'Arabic text can contain combining marks and sequences that should count as one user-perceived character. A scoring engine that counts code points can punish correct typing or reward the wrong thing. Grapheme-aware scoring keeps the comparison honest.',
      },
      {
        type: 'heading',
        text: 'A simple Arabic practice block',
      },
      {
        type: 'list',
        items: [
          'Two minutes on common words at controlled speed.',
          'One 60-second passage with punctuation.',
          'One short drill on the three slowest transitions.',
          'One race or daily run to test the result under pressure.',
        ],
      },
      {
        type: 'paragraph',
        text: 'Track your median speed and accuracy across the week. Arabic typing improves the same way English does: less drama, more repetition, and better feedback.',
      },
    ],
  },
  {
    slug: 'what-is-a-good-typing-speed',
    title: 'What is a good typing speed? WPM, accuracy, and the numbers that matter',
    description:
      'What counts as a good typing speed in WPM, how accuracy changes the real number, and why median speed is more useful than a single lucky run.',
    excerpt:
      'WPM is easy to quote and easy to misread. Here is what the number means, what counts as fast, and which metric you should actually track.',
    category: 'Metrics',
    date: '2026-11-02',
    updated: '2026-11-10',
    readingTime: 6,
    author: 'Isam',
    keywords: [
      'what is a good typing speed',
      'average typing speed',
      'wpm meaning',
      'typing accuracy',
      'typing speed test',
    ],
    cover: '/modes/rooms.svg',
    blocks: [
      {
        type: 'paragraph',
        text: 'Typing speed is usually reported in words per minute, or WPM. The idea is simple: how many words can you produce in a minute? The problem is that a single WPM number hides accuracy, text difficulty, and the difference between raw and net speed.',
      },
      {
        type: 'heading',
        text: 'The quick answer',
      },
      {
        type: 'paragraph',
        text: 'For everyday work, roughly 40–60 WPM is comfortable. Around 60–80 WPM is fast for most people. Above 90–100 WPM you are in the range most people would call very fast. Competitive typists can go much higher, but those numbers are not a useful daily target for everyone.',
      },
      {
        type: 'heading',
        text: 'Accuracy changes the real number',
      },
      {
        type: 'paragraph',
        text: 'A 100 WPM run at 85% accuracy is not the same as a 90 WPM run at 99% accuracy. The first one produces more corrections and more friction in real work. Net speed — the speed of correct text — is the number that matters.',
      },
      {
        type: 'list',
        items: [
          'Below 95% accuracy: prioritise clean runs.',
          '95–98%: you can start adding speed pressure.',
          'Above 98%: speed is usually the next useful lever.',
        ],
      },
      {
        type: 'quote',
        text: 'Your best run is a story. Your median run is your skill.',
      },
      {
        type: 'heading',
        text: 'Raw versus net WPM',
      },
      {
        type: 'paragraph',
        text: 'Raw WPM counts every character you type, including mistakes. Net WPM counts correct characters and usually subtracts errors. Net is closer to what you can actually use. When comparing tools, check which one they report.',
      },
      {
        type: 'heading',
        text: 'Measure over a week',
      },
      {
        type: 'paragraph',
        text: 'Typing speed changes with sleep, keyboard, text, and nerves. One personal best does not prove a new level. Take five or six runs across a week and compare the median. That is the number that will survive a bad day.',
      },
      {
        type: 'heading',
        text: 'What to track instead of a single score',
      },
      {
        type: 'list',
        items: [
          'Median WPM over the week.',
          'Accuracy at a controlled pace.',
          'The three slowest letter transitions.',
          'How often you correct the same mistake.',
        ],
      },
      {
        type: 'paragraph',
        text: 'The goal is not to win one screenshot. It is to make clean, comfortable speed your default.',
      },
    ],
  },
]

export const BLOG_POSTS = [...CORE_BLOG_POSTS, ...EXTRA_BLOG_POSTS].sort((a, b) => b.date.localeCompare(a.date))

export const BLOG_CATEGORIES = Array.from(new Set(BLOG_POSTS.map((post) => post.category)))

export function getPost(slug: string): BlogPost | null {
  return BLOG_POSTS.find((post) => post.slug === slug) ?? null
}

export function getRelatedPosts(slug: string, limit = 2): BlogPost[] {
  const current = getPost(slug)
  if (!current) return BLOG_POSTS.slice(0, limit)
  return BLOG_POSTS.filter((post) => post.slug !== slug)
    .sort((a, b) => Number(b.category === current.category) - Number(a.category === current.category))
    .slice(0, limit)
}

export function headingId(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
