'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  Check,
  Languages as LanguagesIcon,
  Share2,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react'

import { Reveal } from './reveal'
import { ShareCard } from '@/components/ShareCard'
import { BIGRAMS_SLOW, KEY_HEAT, LEADERBOARD, ME } from '@/lib/mock-data'
import {
  detectLandingLang,
  FONT_CLASS,
  LANDING_LANG_COPY,
  LANDING_LANG_ORDER,
  type LandingLangId,
} from '@/lib/landing-languages'

const SHARE_GRID = [true, true, true, true, true, true, true, true, false, false]

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-warm">
      <span className="h-px w-6 bg-warm/60" />
      {children}
    </p>
  )
}

/* ------------------------------------------------------------------------- */

type ScriptPart = { text: string; font?: string; rtl?: boolean; sep?: boolean }

const SCRIPTS: { label: string; parts: ScriptPart[] }[] = [
  { label: 'English', parts: [{ text: 'English' }] },
  { label: 'Arabic', parts: [{ text: 'العربية', font: 'font-arabic', rtl: true }] },
  { label: 'French', parts: [{ text: 'Français' }] },
  {
    label: 'Darija · Arabizi',
    parts: [
      { text: 'الدارجة', font: 'font-arabic', rtl: true },
      { text: '·', sep: true },
      { text: '3arbizi' },
    ],
  },
  { label: 'Amazigh', parts: [{ text: 'ⵜⴰⵎⴰⵣⵉⵖⵜ', font: 'font-tifinagh' }] },
  { label: 'Spanish', parts: [{ text: 'Español' }] },
]

const SCRIPT_SETS = 4

export function ScriptMarquee() {
  return (
    <div
      className="relative flex overflow-hidden border-y border-line bg-panel/30"
      role="group"
      aria-label="Six languages at launch: English, Arabic, French, Darija Arabizi, Amazigh, Spanish"
    >
      <div className="relative z-20 hidden shrink-0 items-center gap-2 border-r border-line/60 bg-ink/70 px-5 py-4 backdrop-blur-sm sm:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-warm" />
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-mute">6 scripts at launch</span>
      </div>
      <div className="relative min-w-0 flex-1 overflow-hidden py-4">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-linear-to-r from-ink to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-linear-to-l from-ink to-transparent" />
        <span className="sr-only">
          Launch languages: English, Arabic, French, Darija Arabizi, Amazigh and Spanish.
        </span>
        <div className="flex w-max animate-marquee" aria-hidden>
          <MarqueeHalf />
          <MarqueeHalf />
        </div>
      </div>
    </div>
  )
}

function MarqueeHalf() {
  return (
    <div className="flex shrink-0">
      {Array.from({ length: SCRIPT_SETS }, (_, set) => (
        <div key={set} className="flex shrink-0 items-center gap-10 pr-10">
          {SCRIPTS.map((s) => (
            <span key={s.label} className="flex items-center gap-10 whitespace-nowrap">
              <span className="flex items-center gap-2">
                {s.parts.map((p, i) => (
                  <span
                    key={`${s.label}-${i}`}
                    dir={p.rtl ? 'rtl' : undefined}
                    className={`text-sm ${p.sep ? 'text-faint' : 'text-dim'} ${p.font ?? ''}`}
                  >
                    {p.text}
                  </span>
                ))}
              </span>
              <span className="h-1 w-1 rounded-full bg-faint" />
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------------- */

const PILLARS = [
  {
    icon: Trophy,
    tag: 'P1',
    title: 'Ranked identity',
    body: 'A rating you actually care about. Seasons, divisions, placement matches, and a ladder that means something.',
  },
  {
    icon: Swords,
    tag: 'P2',
    title: '60-second stakes',
    body: 'One tap, one real opponent, one minute. No lobby, no waiting, no empty promise of a match later.',
  },
  {
    icon: Share2,
    tag: 'P3',
    title: 'Shareable moment',
    body: 'The Daily Gauntlet gives you a result card designed to be pasted into a group chat — and a playable link.',
  },
  {
    icon: Activity,
    tag: 'P4',
    title: 'Real coaching',
    body: 'After every race: the keys and letter pairs that cost you milliseconds, plus one 90-second drill.',
  },
  {
    icon: LanguagesIcon,
    tag: 'P5',
    title: 'Multi-script first',
    body: 'Arabic, Arabizi, Amazigh and French from day one — typography, layout and scoring treated as first-class.',
  },
]

export function Pillars() {
  return (
    <section id="features" className="relative scroll-mt-24 overflow-hidden px-5 py-20 sm:px-8 sm:py-28">
      <div className="pointer-events-none absolute -left-40 top-24 h-80 w-80 rounded-full bg-warm/[0.05] blur-[110px]" />
      <div className="pointer-events-none absolute -right-32 bottom-10 h-72 w-72 rounded-full bg-cold/[0.04] blur-[110px]" />
      <div className="mx-auto w-full max-w-6xl">
        <Reveal className="max-w-2xl">
          <Eyebrow>Five pillars</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-balance sm:text-5xl">
            A test measures you. An arena gives you a reason to return.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-dim">
            Every feature serves one of these. If it doesn’t, it doesn’t ship.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PILLARS.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.05}>
              <motion.article
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="group relative h-full overflow-hidden rounded-2xl border border-line bg-panel p-6 transition-colors duration-200 hover:border-warm/35"
              >
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-warm/[0.06] opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
                <div className="flex items-start justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-raise text-warm">
                    <p.icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <span className="font-mono text-[10px] tracking-widest text-faint">{p.tag}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">{p.body}</p>
              </motion.article>
            </Reveal>
          ))}

          <Reveal delay={0.25}>
            <div className="flex h-full flex-col justify-between rounded-2xl border border-warm/25 bg-linear-to-br from-warm/[0.1] to-transparent p-6">
              <div>
                <Sparkles className="h-5 w-5 text-warm" strokeWidth={1.8} />
                <h3 className="mt-5 text-lg font-bold">The one-line thesis</h3>
                <p className="mt-2 text-sm leading-relaxed text-dim">
                  Chess.com, but for typing. The missing product is not another test — it’s the ranked, social,
                  spectatable arena around it.
                </p>
              </div>
              <Link
                href="/play/duel"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-warm transition-colors hover:text-fg"
              >
                Try the arena <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------------- */

export function DailySection() {
  return (
    <section id="daily" className="relative scroll-mt-24 overflow-hidden border-t border-line px-5 py-20 sm:px-8 sm:py-28">
      <div className="pointer-events-none absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-warm/[0.07] blur-[120px]" />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[1fr_380px] lg:gap-16">
        <Reveal>
          <Eyebrow>The daily loop</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-balance sm:text-5xl">
            One text. The whole world. A card worth sending.
          </h2>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-dim">
            Every day at midnight, a new Gauntlet unlocks. Everyone types the same text. You get three attempts, your
            best counts, and a card that turns a private score into a conversation.
          </p>

          <ul className="mt-8 flex flex-col gap-4">
            {[
              'Same text worldwide — comparison is finally meaningful.',
              'Three attempts a day. The best one is the one you share.',
              'A consistency grid, not a rank, so average players share too.',
              'The link opens the same text — playable without signup.',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-dim">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-warm/15 text-warm">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-9 flex flex-wrap gap-3">
            <Link
              href="/play/daily"
              className="group inline-flex items-center gap-2 rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink transition-transform active:scale-[0.98]"
            >
              Play today’s Gauntlet
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/play/result"
              className="inline-flex items-center gap-2 rounded-lg border border-line px-5 py-3 text-sm font-semibold text-fg transition-colors hover:bg-raise"
            >
              See a result card
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mx-auto w-full max-w-sm">
          <div className="[perspective:1200px]">
            <motion.div
              whileHover={{ rotateY: -4, rotateX: 3 }}
              transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
              className="[transform-style:preserve-3d]"
            >
              <ShareCard
                number={142}
                country="MA"
                wpm={87}
                accuracy={97.4}
                consistency={93}
                streak={12}
                grid={SHARE_GRID}
              />
            </motion.div>
          </div>
          <p className="mt-4 text-center text-xs leading-relaxed text-mute">
            The share card is the growth engine: not a leaderboard, not a marketing page — a playable challenge.
          </p>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------------- */

const HEAT_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

export function CoachSection() {
  return (
    <section id="coach" className="relative scroll-mt-24 overflow-hidden border-t border-line px-5 py-20 sm:px-8 sm:py-28">
      <div className="pointer-events-none absolute -left-28 top-1/3 h-96 w-96 rounded-full bg-cold/[0.06] blur-[120px]" />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-2 lg:gap-16">
        <Reveal className="order-2 lg:order-1">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-warm/[0.08] blur-3xl" />
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Key latency vs your baseline</h3>
              <span className="font-mono text-[10px] text-mute">faster → slower</span>
            </div>

            <div className="mt-5 flex flex-col gap-1.5">
              {HEAT_ROWS.map((row, r) => (
                <div key={row} className="flex gap-1.5" style={{ paddingLeft: `${r * 4}%` }}>
                  {row.split('').map((k) => {
                    const v = KEY_HEAT[k] ?? 1
                    const slow = Math.max(0, Math.min(1, (v - 0.9) / 0.7))
                    return (
                      <div
                        key={k}
                        className="grid aspect-square min-w-0 max-w-12 flex-1 place-items-center rounded-md border border-line font-mono text-xs sm:text-sm"
                        style={{
                          backgroundColor: `color-mix(in srgb, var(--color-warm) ${Math.round(slow * 85)}%, var(--color-panel))`,
                        }}
                        title={`${k}: ${Math.round(v * 100)}% of baseline`}
                      >
                        <span className={slow > 0.55 ? 'font-bold text-warm-ink' : 'text-dim'}>{k}</span>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="mt-7 border-t border-line pt-5">
              <h4 className="text-sm font-semibold">Slowest letter pairs</h4>
              <ul className="mt-4 flex flex-col gap-3">
                {BIGRAMS_SLOW.slice(0, 3).map((b) => (
                  <li key={b.pair} className="grid grid-cols-[3rem_1fr_3.5rem] items-center gap-3 text-sm">
                    <span className={`font-mono font-semibold ${/[\u0600-\u06FF]/.test(b.pair) ? 'font-arabic' : ''}`}>
                      {b.pair}
                    </span>
                    <span className="relative h-2 rounded-full bg-line">
                      <span
                        className="absolute inset-y-0 left-0 rounded-full bg-warm"
                        style={{ width: `${(b.ms / BIGRAMS_SLOW[0].ms) * 100}%` }}
                      />
                      <span
                        className="absolute -inset-y-1 w-0.5 bg-dim"
                        style={{ left: `${(b.global / BIGRAMS_SLOW[0].ms) * 100}%` }}
                      />
                    </span>
                    <span className="tabular text-right font-mono text-xs text-dim">{b.ms}ms</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="order-1 lg:order-2">
          <Eyebrow>The coach</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-balance sm:text-5xl">
            It doesn’t say “practice more.” It tells you what cost you time.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-dim">
            Typing tools measure a number. Keystorm measures the milliseconds between them — per key, per letter pair,
            per script — and turns the worst ones into one short drill.
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              'Per-key latency vs your own baseline and the global one.',
              'Slowest bigrams, including Arabic pairs like ي→ة.',
              'Error taxonomy: substitutions, omissions, transpositions.',
              'One 90-second drill generated from this exact run.',
            ].map((item) => (
              <li key={item} className="rounded-xl border border-line bg-panel p-4 text-sm text-dim">
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex items-center gap-3 rounded-xl border border-ok/25 bg-ok/[0.06] p-4 text-sm">
            <span className="font-mono text-ok">+18%</span>
            <span className="text-dim">your ou latency improved in 14 days — the most motivating sentence we can print.</span>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------------- */

export function LanguagesSection() {
  const reduce = useReducedMotion()
  const [lang, setLang] = useState<LandingLangId>('en')

  useEffect(() => {
    setLang(detectLandingLang())
  }, [])

  const copy = LANDING_LANG_COPY[lang]
  const contentFont = FONT_CLASS[copy.font]
  const quoteFont = FONT_CLASS[copy.quoteFont]

  return (
    <section id="languages" className="relative scroll-mt-24 overflow-hidden border-t border-line px-5 py-20 sm:px-8 sm:py-28">
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[700px] -translate-x-1/2 rounded-full bg-cold/[0.06] blur-[100px]" />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <div aria-live="polite" className={contentFont}>
            <motion.div
              key={`copy-${copy.id}`}
              lang={copy.htmlLang}
              dir={copy.dir}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            >
              <Eyebrow>{copy.eyebrow}</Eyebrow>
              <h2 className="mt-4 text-3xl font-black tracking-tight text-balance sm:text-5xl">{copy.title}</h2>
              <p className="mt-5 text-base leading-relaxed text-dim">{copy.body}</p>
            </motion.div>
          </div>

          <div dir="ltr" role="group" aria-label="Section language" className="mt-7 flex flex-wrap gap-2">
            {LANDING_LANG_ORDER.map((id) => {
              const option = LANDING_LANG_COPY[id]
              const active = id === lang
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLang(id)}
                  aria-pressed={active}
                  lang={option.htmlLang}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink ${
                    active
                      ? 'border-warm/60 bg-warm/15 font-semibold text-warm'
                      : 'border-line bg-panel text-dim hover:border-line hover:bg-raise hover:text-fg'
                  } ${id === 'ar' ? 'font-arabic' : id === 'zgh' ? 'font-tifinagh' : ''}`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          <motion.p
            key={`note-${copy.id}`}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            lang={copy.htmlLang}
            dir={copy.dir}
            className={`mt-5 flex items-center gap-2 text-xs text-mute ${contentFont}`}
          >
            <Check className="h-3.5 w-3.5 shrink-0 text-ok" />
            {copy.note}
          </motion.p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-2xl border border-line bg-panel p-6 sm:p-8">
            <motion.div
              key={`quote-${copy.id}`}
              lang={copy.htmlLang}
              dir={copy.quoteDir}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            >
              <p dir={copy.quoteDir} className={`${quoteFont} text-2xl leading-loose text-fg sm:text-3xl`}>
                {copy.quote}
              </p>
              <p dir="ltr" className="mt-4 text-sm italic text-mute">
                “{copy.quoteTranslation}”
              </p>
            </motion.div>
            <div
              dir={copy.dir}
              className="mt-7 grid grid-cols-2 gap-3 border-t border-line pt-6 text-xs text-mute sm:grid-cols-4"
            >
              {copy.features.map((f) => (
                <span
                  key={`${copy.id}-${f}`}
                  lang={copy.htmlLang}
                  className={`rounded-lg bg-raise px-3 py-2 text-center text-dim ${contentFont}`}
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------------- */

export function LeaderboardSection() {
  const rows = LEADERBOARD.slice(0, 5)
  return (
    <section id="leaderboard" className="relative scroll-mt-24 overflow-hidden border-t border-line px-5 py-20 sm:px-8 sm:py-28">
      <div className="pointer-events-none absolute -right-28 top-1/4 h-96 w-96 rounded-full bg-warm/[0.06] blur-[120px]" />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <Reveal>
          <Eyebrow>The ladder</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-balance sm:text-5xl">
            “I’m Diamond III in typing.” Say it without laughing.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-dim">
            ELO tuned for speed, weekly leagues of 30, promotions and demotions, seasons that reset softly. A visible
            rank is the strongest retention mechanic competitive gaming has ever produced.
          </p>
          <Link
            href="/leaderboard"
            className="group mt-8 inline-flex items-center gap-2 rounded-lg border border-line px-5 py-3 text-sm font-semibold text-fg transition-colors hover:bg-raise"
          >
            Open the leaderboard
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="overflow-hidden rounded-2xl border border-line bg-panel">
            <div className="flex items-center justify-between border-b border-line px-5 py-3 text-xs text-mute">
              <span className="font-mono">Global · Season 1 · Monsoon</span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-ok" /> live
              </span>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line/60 text-left text-[11px] uppercase tracking-wider text-faint">
                  <th className="w-12 px-5 py-2.5 font-medium">#</th>
                  <th className="py-2.5 font-medium">Player</th>
                  <th className="py-2.5 pr-5 text-right font-medium">Rating</th>
                  <th className="hidden py-2.5 pr-5 text-right font-medium sm:table-cell">Best</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.handle} className="border-b border-line/50">
                    <td className="px-5 py-3">
                      <span className={`tabular font-mono ${i < 3 ? 'font-bold text-warm' : 'text-dim'}`}>{i + 1}</span>
                    </td>
                    <td className="py-3">
                      <span className="flex items-center gap-2.5">
                        <span className="font-mono text-[10px] text-mute">{r.flag}</span>
                        <span className="font-semibold">{r.handle}</span>
                        {i === 0 && <span className="rounded bg-warm/15 px-1.5 py-0.5 text-[9px] font-bold text-warm">GM</span>}
                      </span>
                    </td>
                    <td className="tabular py-3 pr-5 text-right font-mono font-semibold">{r.rating}</td>
                    <td className="tabular hidden py-3 pr-5 text-right font-mono text-dim sm:table-cell">{r.bestWpm}</td>
                  </tr>
                ))}
                <tr className="bg-warm/[0.07]">
                  <td className="px-5 py-3">
                    <span className="tabular font-mono text-warm">{ME.globalRank.toLocaleString('en-US')}</span>
                  </td>
                  <td className="py-3">
                    <span className="flex items-center gap-2.5">
                      <span className="font-mono text-[10px] text-mute">{ME.country}</span>
                      <span className="font-semibold text-warm">{ME.handle} · you</span>
                      <span className="hidden text-[10px] text-mute sm:inline">{ME.division}</span>
                    </span>
                  </td>
                  <td className="tabular py-3 pr-5 text-right font-mono font-semibold text-warm">{ME.rating}</td>
                  <td className="tabular hidden py-3 pr-5 text-right font-mono text-dim sm:table-cell">{ME.bestWpm}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------------- */

export function ArenaSection() {
  return (
    <section id="arena" className="scroll-mt-24 px-5 py-16 sm:px-8 sm:py-24">
      <Reveal className="mx-auto w-full max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl border border-warm/25 bg-panel px-6 py-14 text-center sm:px-10 sm:py-20">
          <div className="arena-lines pointer-events-none absolute inset-0 opacity-40" aria-hidden />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-warm/[0.12] blur-[100px]" aria-hidden />
          <div className="relative">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-warm">v2 · the spectacle</p>
            <h2 className="mt-4 text-4xl font-black tracking-[-0.04em] sm:text-6xl">Arena Nights.</h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-dim">
              100 players. Six rounds. The slowest 20% eliminated each round. One storm, built to be watched, clipped
              and streamed.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 font-mono text-xs text-mute">
              <span>100 players</span>
              <span className="h-1 w-1 rounded-full bg-faint" />
              <span>6 rounds</span>
              <span className="h-1 w-1 rounded-full bg-faint" />
              <span>1 storm</span>
            </div>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/play/duel"
                className="inline-flex items-center gap-2 rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink transition-transform active:scale-[0.98]"
              >
                Warm up with a duel <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/play/daily"
                className="inline-flex items-center gap-2 rounded-lg border border-line px-5 py-3 text-sm font-semibold text-fg transition-colors hover:bg-raise"
              >
                Play today’s Gauntlet
              </Link>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

/* ------------------------------------------------------------------------- */

export function FinalCta() {
  const reduce = useReducedMotion()
  return (
    <section className="relative overflow-hidden border-t border-line px-5 py-24 text-center sm:px-8 sm:py-32">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-warm/[0.09] blur-[120px]" />
      <div className="landing-dots pointer-events-none absolute inset-0 opacity-40" aria-hidden />
      <Reveal className="relative mx-auto max-w-3xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-warm">Make typing a sport</p>
        <h2 className="mt-5 text-4xl font-black tracking-[-0.04em] text-balance sm:text-6xl">
          A minute from now, you’ll know your rank.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-dim">
          No signup wall. No ads in ranked. The text is the game — and the storm is already running.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/play/daily"
            className="group inline-flex items-center gap-2 rounded-xl bg-warm px-7 py-4 text-sm font-bold text-warm-ink transition-transform active:scale-[0.98]"
          >
            Play free — Daily Gauntlet
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/play/duel"
            className="inline-flex items-center gap-2 rounded-xl border border-line px-7 py-4 text-sm font-semibold text-fg transition-colors hover:bg-raise"
          >
            <Swords className="h-4 w-4" /> Enter a duel
          </Link>
        </div>
        <p className="mt-4 text-xs text-mute">
          Want the storm to remember you?{' '}
          <Link href="/register" className="font-semibold text-warm transition-colors hover:text-fg">
            Create a free account
          </Link>{' '}
          or{' '}
          <Link href="/login" className="font-semibold text-warm transition-colors hover:text-fg">
            log in
          </Link>
          .
        </p>
        <motion.div
          aria-hidden
          animate={reduce ? { opacity: 0.3 } : { opacity: [0.25, 0.6, 0.25] }}
          transition={reduce ? { duration: 0 } : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="mx-auto mt-12 h-px w-40 bg-linear-to-r from-transparent via-warm to-transparent"
        />
      </Reveal>
    </section>
  )
}

/* ------------------------------------------------------------------------- */

export function LandingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-line px-5 py-12 sm:px-8">
      <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-[640px] -translate-x-1/2 rounded-full bg-warm/[0.04] blur-[90px]" />
      <div className="relative mx-auto grid w-full max-w-6xl gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <p className="flex items-baseline text-xl font-black tracking-tight">
            <span className="text-fg">Key</span>
            <span className="mx-[1px] inline-block h-[0.7em] w-[3px] -skew-x-[20deg] self-center bg-warm" aria-hidden />
            <span className="italic text-warm">storm</span>
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-mute">
            Typing is a sport. Keystorm is its arena — ranked, seasonal, shareable, and Arabic-first.
          </p>
          <p className="mt-5 font-mono text-xs text-faint">keystorm.isamchajia.dev</p>
        </div>

        <FooterColumn
          title="Play"
          links={[
            { label: 'Daily Gauntlet', href: '/play/daily' },
            { label: 'Ranked duel', href: '/play/duel' },
            { label: 'Result & coach', href: '/play/result' },
            { label: 'Leaderboard', href: '/leaderboard' },
          ]}
        />
        <FooterColumn
          title="Explore"
          links={[
            { label: 'Features', href: '#features' },
            { label: 'The coach', href: '#coach' },
            { label: 'Languages', href: '#languages' },
            { label: 'Arena Nights', href: '#arena' },
            { label: 'Field notes', href: '/blog' },
          ]}
        />
      </div>

      <div className="mx-auto mt-10 flex w-full max-w-6xl flex-col gap-2 border-t border-line pt-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
        <span>© 2026 Keystorm. A portfolio product, built in public.</span>
        <span className="font-mono">Mock preview · no account required</span>
      </div>
    </footer>
  )
}

function FooterColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-mute">{title}</h3>
      <ul className="mt-4 flex flex-col gap-2.5 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-dim transition-colors hover:text-fg">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
