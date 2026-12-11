'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Clock3,
  Code2,
  FileText,
  Keyboard,
  Play,
  Quote,
  RefreshCw,
  Shuffle,
  Sparkles,
  Swords,
  Timer,
  UserRound,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { DrillModal } from '@/components/DrillModal'
import { Keyboard as OnScreenKeyboard } from '@/components/Keyboard'
import { RunEcho } from '@/components/run-echo'
import { TypingText } from '@/components/TypingText'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import { useGameSettings } from '@/lib/game'
import { useSession } from '@/lib/session'
import { playFinishSound, playLoseSound } from '@/lib/sound'
import { fetchRaceText } from '@/lib/text-corpus'

type PracticeMode = 'time' | 'words' | 'quote' | 'custom'
type SourceId = 'mixed' | 'prose' | 'code' | 'arabic'

const SOURCES: Record<SourceId, { label: string; note: string; text: string; dir?: 'rtl' }> = {
  mixed: {
    label: 'Mixed',
    note: 'Everyday English',
    text: 'the storm does not ask if you are ready. it arrives, it moves fast, and it rewards the hands that stay calm and the eyes that stay on the next word, not the last one.',
  },
  prose: {
    label: 'Prose',
    note: 'Rhythm and flow',
    text: 'a good race is not won by typing faster than your hands can think. it is won by breathing, by looking one word ahead, and by letting accuracy carry the speed.',
  },
  code: {
    label: 'Code',
    note: 'Symbols and syntax',
    text: 'const pace = (correct, seconds) => Math.round(correct / (seconds / 60) / 5); // speed is a result, not a command',
  },
  arabic: {
    label: 'Arabic',
    note: 'RTL practice',
    dir: 'rtl',
    text: 'لا تنظر إلى يديك. انظر إلى الكلمة التالية، ودع أصابعك تجد طريقها وحدها. السرعة تأتي من الهدوء، والهدوء يأتي من التكرار كل يوم.',
  },
}

const QUOTES = [
  { text: 'speed is not a sprint you force, it is a rhythm you find.', author: 'Keystorm training note' },
  { text: 'the keyboard rewards the calm hand and the curious mind.', author: 'Keystorm training note' },
  { text: 'look one word ahead; the fingers will follow the eyes.', author: 'Keystorm training note' },
]

const MODES: { id: PracticeMode; label: string; icon: typeof Clock3 }[] = [
  { id: 'time', label: 'Timed', icon: Timer },
  { id: 'words', label: 'Words', icon: FileText },
  { id: 'quote', label: 'Quote', icon: Sparkles },
  { id: 'custom', label: 'Custom', icon: Code2 },
]

const TIMES = [15, 30, 60, 120]
const WORD_COUNTS = [10, 25, 50, 100]

function repeatTo(text: string, minLength: number) {
  const clean = text.trim()
  let out = clean
  while (out.length < minLength) out += ` ${clean}`
  return out
}

function takeWords(text: string, count: number) {
  const words = text.trim().split(/\s+/)
  if (!words.length) return ''
  return Array.from({ length: count }, (_, i) => words[i % words.length]).join(' ')
}

export function FreePlay() {
  const { settings } = useGameSettings()
  const { session } = useSession()
  const signedIn = Boolean(session)
  const [mode, setMode] = useState<PracticeMode>('time')
  const [source, setSource] = useState<SourceId>('mixed')
  const [seconds, setSeconds] = useState(60)
  const [wordCount, setWordCount] = useState(25)
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [customText, setCustomText] = useState('')
  const [activeText, setActiveText] = useState('')
  const [setupOpen, setSetupOpen] = useState(true)
  const [result, setResult] = useState<RunStats | null>(null)
  const [drillOpen, setDrillOpen] = useState(false)
  const [echoOpen, setEchoOpen] = useState(false)
  const [starting, setStarting] = useState(false)
  const [activeDir, setActiveDir] = useState<'ltr' | 'rtl'>('ltr')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeTitle, setActiveTitle] = useState<string | null>(null)

  useEffect(() => {
    setSeconds(settings.practiceDefaultSeconds)
    setWordCount(settings.practiceDefaultWords)
  }, [settings.practiceDefaultSeconds, settings.practiceDefaultWords])

  useEffect(() => {
    if (!settings.practiceCustomText && mode === 'custom') setMode('time')
    if (!settings.practiceCodeMode && source === 'code') setSource('mixed')
  }, [settings.practiceCustomText, settings.practiceCodeMode, mode, source])

  const setupText = useMemo(() => {
    if (mode === 'custom') return customText.trim()
    if (mode === 'quote') return QUOTES[quoteIndex].text
    if (mode === 'words') return takeWords(SOURCES[source].text, wordCount)
    return repeatTo(SOURCES[source].text, 1200)
  }, [mode, customText, quoteIndex, source, wordCount])

  useEffect(() => {
    if (mode === 'custom') {
      setActiveDir(/[\u0600-\u06FF]/.test(customText) ? 'rtl' : 'ltr')
      return
    }
    setActiveDir(SOURCES[source].dir ?? 'ltr')
  }, [mode, source, customText])

  const engine = useTyping(activeText, {
    enabled: !setupOpen && !result,
    timeLimit: mode === 'time' ? seconds : undefined,
    onFinish: setResult,
  })

  const dir = activeDir
  const racing = !setupOpen && engine.started && !result
  const canStart = mode !== 'custom' || setupText.length >= 20
  const runBadge =
    mode === 'time'
      ? `${seconds}s · ${SOURCES[source].label}`
      : mode === 'words'
        ? `${wordCount} words · ${SOURCES[source].label}`
        : mode === 'quote'
          ? 'Random quote'
          : 'Custom text'

  useEffect(() => {
    if (!result) return
    const id = window.setTimeout(() => {
      if (result.accuracy > 60) playFinishSound()
      else playLoseSound()
      setEchoOpen(true)
    }, 950)
    return () => window.clearTimeout(id)
  }, [result])

  useEffect(() => {
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && racing) {
        event.preventDefault()
        engine.reset()
        setResult(null)
        setSetupOpen(true)
      }
    }
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [engine, racing])

  const pullText = async (excludeId?: string | null) => {
    if (mode !== 'time' && mode !== 'words') return null
    const { text } = await fetchRaceText({
      mode: 'freeplay',
      lang: source === 'arabic' ? 'ar' : 'en',
      category: source === 'prose' ? 'prose' : source === 'code' ? 'code' : null,
      difficultyMin: 1,
      difficultyMax: 5,
      excludeId: excludeId ?? null,
    })
    if (!text) return null
    return {
      text: mode === 'words' ? takeWords(text.content, wordCount) : repeatTo(text.content, 1200),
      dir: text.dir,
      id: text.id,
      title: text.title,
    }
  }

  const start = async () => {
    if (!canStart || starting) return

    let next = {
      text: setupText,
      dir: (mode === 'custom'
        ? /[\u0600-\u06FF]/.test(customText)
          ? 'rtl'
          : 'ltr'
        : SOURCES[source].dir ?? 'ltr') as 'ltr' | 'rtl',
      id: null as string | null,
      title: mode === 'quote' ? 'Random quote' : null,
    }

    if (mode === 'time' || mode === 'words') {
      setStarting(true)
      const pulled = await pullText(null)
      setStarting(false)
      if (pulled) next = pulled
    }

    engine.reset()
    setResult(null)
    setActiveDir(next.dir)
    setActiveId(next.id)
    setActiveTitle(next.title)
    setActiveText(next.text)
    setSetupOpen(false)
  }

  const again = () => {
    engine.reset()
    setResult(null)
    setEchoOpen(false)
  }

  const newSetup = () => {
    engine.reset()
    setResult(null)
    setEchoOpen(false)
    setActiveText('')
    setSetupOpen(true)
  }

  const newText = async () => {
    if (starting) return
    if (mode !== 'time' && mode !== 'words') {
      again()
      return
    }
    setStarting(true)
    const pulled = await pullText(activeId)
    setStarting(false)
    if (!pulled) return
    engine.reset()
    setResult(null)
    setEchoOpen(false)
    setActiveDir(pulled.dir)
    setActiveId(pulled.id)
    setActiveTitle(pulled.title)
    setActiveText(pulled.text)
  }

  return (
    <AppFrame active="play" quiet={racing}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div
          className={`mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-5 sm:px-8 ${
            setupOpen ? 'py-8 sm:py-12' : 'py-4 sm:py-6'
          }`}
        >
          {setupOpen && (
            <div className="flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cold/30 bg-cold/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-cold">
                  <Keyboard className="h-3.5 w-3.5" />
                  Free play
                </span>
                <span className="rounded-full border border-line bg-panel/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">
                  Unranked
                </span>
              </div>
              <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">Your pace. No pressure.</h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-mute">
                Pick a length, choose a source, and type. No rating, no timer anxiety — unless you ask for it.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/play/duel?opponent=bot"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel/80 px-3 text-sm font-semibold text-dim transition-colors hover:border-cold/50 hover:text-cold"
              >
                <Bot className="h-4 w-4" />
                Race the bot
              </Link>
              <Link
                href="/play/duel"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel/80 px-3 text-sm font-semibold text-dim transition-colors hover:border-warm/50 hover:text-warm"
              >
                <Swords className="h-4 w-4" />
                Casual duel
              </Link>
            </div>
            </div>
          )}

          {setupOpen ? (
            <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <section className="rounded-2xl border border-line bg-panel/75 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-warm">Practice setup</p>
                    <h2 className="mt-1 text-xl font-bold tracking-tight">Build your run</h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-mute">
                    <UserRound className="h-3.5 w-3.5" />
                    {signedIn ? `Signed in · ${session?.handle ?? 'you'}` : 'Guest friendly'}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MODES.filter((item) => item.id !== 'custom' || settings.practiceCustomText).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMode(id)}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors ${
                        mode === id
                          ? 'border-warm/60 bg-warm/10 text-warm'
                          : 'border-line bg-ink/30 text-mute hover:border-fg/20 hover:text-fg'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  ))}
                </div>

                {(mode === 'time' || mode === 'words') && (
                  <div className="mt-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-mute">Source</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(Object.entries(SOURCES) as [SourceId, (typeof SOURCES)[SourceId]][]).filter(([id]) => id !== 'code' || settings.practiceCodeMode).map(([id, item]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSource(id)}
                          className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                            source === id
                              ? 'border-cold/55 bg-cold/10'
                              : 'border-line bg-ink/30 hover:border-fg/20'
                          }`}
                        >
                          <span className={`block text-sm font-semibold ${source === id ? 'text-cold' : 'text-dim'}`}>
                            {item.label}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-mute">{item.note}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {mode === 'time' && (
                  <div className="mt-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-mute">Duration</p>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {TIMES.map((time) => (
                        <button
                          key={time}
                          type="button"
                          onClick={() => setSeconds(time)}
                          className={`rounded-lg border py-2 text-sm font-bold transition-colors ${
                            seconds === time
                              ? 'border-warm/60 bg-warm/10 text-warm'
                              : 'border-line bg-ink/30 text-mute hover:text-fg'
                          }`}
                        >
                          {time}s
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {mode === 'words' && (
                  <div className="mt-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-mute">Word count</p>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {WORD_COUNTS.map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setWordCount(count)}
                          className={`rounded-lg border py-2 text-sm font-bold transition-colors ${
                            wordCount === count
                              ? 'border-warm/60 bg-warm/10 text-warm'
                              : 'border-line bg-ink/30 text-mute hover:text-fg'
                          }`}
                        >
                          {count}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {mode === 'quote' && (
                  <div className="mt-5 rounded-xl border border-line bg-ink/35 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-mute">Random quote</p>
                        <p className="mt-2 text-sm leading-relaxed text-dim">“{QUOTES[quoteIndex].text}”</p>
                        <p className="mt-2 font-mono text-[11px] text-mute">— {QUOTES[quoteIndex].author}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQuoteIndex((i) => (i + 1) % QUOTES.length)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 py-2 text-xs font-semibold text-mute transition-colors hover:text-fg"
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                        Shuffle
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'custom' && (
                  <div className="mt-5">
                    <label className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-mute">Custom text or code</span>
                      <textarea
                        value={customText}
                        onChange={(event) => setCustomText(event.target.value)}
                        rows={7}
                        spellCheck={false}
                        placeholder="Paste a paragraph, a code snippet, or anything you want to practise…"
                        className="mt-2 w-full resize-y rounded-xl border border-line bg-ink px-4 py-3 font-mono text-sm leading-relaxed text-fg outline-none placeholder:text-faint focus:border-warm/60"
                      />
                    </label>
                    <p className={`mt-1.5 text-[11px] ${canStart ? 'text-mute' : 'text-warm'}`}>
                      {canStart ? 'Paste is allowed here — this is practice, not ranked.' : 'Add at least 20 characters.'}
                    </p>
                  </div>
                )}

                <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-center gap-2 text-xs text-mute">
                    <Check className="h-4 w-4 text-ok" />
                    No rating change · local only
                  </p>
                  <button
                    type="button"
                    onClick={start}
                    disabled={!canStart || starting}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-warm px-5 text-sm font-bold text-warm-ink transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {starting ? 'Loading…' : 'Start practice'}
                  </button>
                </div>
              </section>

              <aside className="space-y-3">
                {signedIn ? (
                  <div className="rounded-2xl border border-line bg-panel/65 p-5">
                    <div className="grid h-10 w-10 place-items-center rounded-lg bg-ok/10 text-ok">
                      <UserRound className="h-5 w-5" />
                    </div>
                    <h2 className="mt-3 text-base font-bold">Signed in</h2>
                    <p className="mt-1 text-xs leading-relaxed text-mute">
                      You&apos;re practising as{' '}
                      <span className="font-semibold text-fg">{session?.handle ?? 'your account'}</span>. Runs here
                      stay unranked — head to Duel or the Gauntlet when you want them to count.
                    </p>
                    <div className="mt-4 grid gap-2">
                      <Link
                        href="/play/duel?opponent=bot"
                        className="inline-flex items-center justify-between rounded-lg border border-line bg-raise px-3 py-2 text-xs font-semibold text-dim transition-colors hover:border-cold/40 hover:text-cold"
                      >
                        Race a computer <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href="/play/duel"
                        className="inline-flex items-center justify-between rounded-lg border border-line bg-raise px-3 py-2 text-xs font-semibold text-dim transition-colors hover:border-warm/40 hover:text-warm"
                      >
                        Play a casual duel <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-line bg-panel/65 p-5">
                    <div className="grid h-10 w-10 place-items-center rounded-lg bg-cold/10 text-cold">
                      <UserRound className="h-5 w-5" />
                    </div>
                    <h2 className="mt-3 text-base font-bold">Guest mode</h2>
                    <p className="mt-1 text-xs leading-relaxed text-mute">
                      No account needed. Practise solo, race the bot, or jump into a casual ghost duel. Human
                      duels, rooms, Battle Royale, and ranked progression need a permanent account.
                    </p>
                    <div className="mt-4 grid gap-2">
                      <Link
                        href="/play/duel?opponent=bot"
                        className="inline-flex items-center justify-between rounded-lg border border-line bg-raise px-3 py-2 text-xs font-semibold text-dim transition-colors hover:border-cold/40 hover:text-cold"
                      >
                        Race a computer <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href="/play/duel"
                        className="inline-flex items-center justify-between rounded-lg border border-line bg-raise px-3 py-2 text-xs font-semibold text-dim transition-colors hover:border-warm/40 hover:text-warm"
                      >
                        Play a casual duel <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                      <Link href="/login" className="rounded-lg border border-line px-2 py-2 text-center text-[11px] font-semibold text-mute transition-colors hover:text-fg">
                        Log in
                      </Link>
                      <Link href="/register" className="rounded-lg bg-warm/10 px-2 py-2 text-center text-[11px] font-bold text-warm transition-colors hover:bg-warm/15">
                        Create account
                      </Link>
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-line bg-panel/50 p-5">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mute">
                    <Clock3 className="h-4 w-4 text-warm" />
                    Good practice
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-mute">
                    Start slow enough to stay clean. Accuracy is the speed limit, not the thing you fix afterwards.
                  </p>
                </div>
              </aside>
            </div>
          ) : (
            <section className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={newSetup}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-mute transition-colors hover:text-fg"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Practice setup
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-line bg-panel/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">
                    {runBadge}
                  </span>
                  <button
                    type="button"
                    onClick={again}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Restart
                  </button>
                  {(mode === 'time' || mode === 'words') && (
                    <button
                      type="button"
                      onClick={newText}
                      disabled={starting}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg disabled:opacity-40"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      {starting ? '…' : 'New text'}
                    </button>
                  )}
                  <Link
                    href="/play"
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg"
                  >
                    Exit
                  </Link>
                </div>
              </div>

              <div className="mt-4 grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                <Stat label="Time" value={`${engine.elapsed.toFixed(1)}s`} />
                <Stat label="Live WPM" value={String(engine.live.wpm)} accent />
                <Stat
                  label="Accuracy"
                  value={`${engine.live.accuracy.toFixed(1)}%`}
                  danger={engine.started && !result && engine.live.accuracy < 60}
                />
                <Stat label="Wrong" value={String(engine.live.mistakes)} danger={engine.live.mistakes > 0} />
              </div>

              <div className="mt-4 flex min-h-0 flex-1 flex-col rounded-2xl border border-line bg-panel/80 p-4 sm:p-5">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-warm">
                    {result ? 'Run complete' : engine.started ? 'In progress' : 'Press any key to start'}
                  </p>
                  <div className="flex min-w-0 items-center gap-2">
                    {activeTitle && (
                      <span className="hidden max-w-[16rem] truncate text-[11px] font-medium text-mute sm:inline">
                        {activeTitle}
                      </span>
                    )}
                    <p className="shrink-0 text-xs text-mute">
                      {engine.index}/{engine.chars.length} characters
                    </p>
                  </div>
                </div>
                <TypingText
                  chars={engine.chars}
                  typed={engine.typed}
                  dir={dir}
                  started={engine.started}
                  size="lg"
                  scrollable
                  scrollClassName="mt-4 min-h-[7rem] flex-1 pr-2"
                />
              </div>

              {!result && (
                <div className="mt-4 hidden shrink-0 md:block">
                  <OnScreenKeyboard next={engine.chars[engine.index]} layout={dir === 'rtl' ? 'arabic' : 'auto'} />
                </div>
              )}

              {result && (
                <div className="mt-5 shrink-0 rounded-2xl border border-ok/25 bg-ok/[0.04] p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="flex items-center gap-2 text-sm font-bold text-ok">
                        <Check className="h-4 w-4" />
                        Run complete
                      </p>
                      <p className="mt-1 text-xs text-mute">Unranked practice · nothing changed on your profile.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrillOpen(true)}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-raise px-3 text-xs font-semibold text-dim transition-colors hover:border-warm/40 hover:text-warm"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      90s coach drill
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <ResultStat label="WPM" value={result.wpm} />
                    <ResultStat label="Accuracy" value={`${result.accuracy.toFixed(1)}%`} />
                    <ResultStat label="Consistency" value={`${result.consistency}%`} />
                    <ResultStat label="Net CPM" value={result.netCpm} />
                    <ResultStat label="Wrong" value={result.mistakes ?? 0} />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={again}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-warm px-4 text-sm font-bold text-warm-ink"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Race again
                    </button>
                    {(mode === 'time' || mode === 'words') && (
                      <button
                        type="button"
                        onClick={newText}
                        disabled={starting}
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold text-dim transition-colors hover:text-fg disabled:opacity-40"
                      >
                        <Shuffle className="h-4 w-4" />
                        {starting ? 'Loading…' : 'New text'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={newSetup}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold text-dim transition-colors hover:text-fg"
                    >
                      New setup
                    </button>
                    <button
                      type="button"
                      onClick={() => setEchoOpen(true)}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold text-dim transition-colors hover:text-fg"
                    >
                      <Quote className="h-4 w-4" />
                      See what you typed
                    </button>
                    <Link
                      href="/play/duel?opponent=bot"
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold text-dim transition-colors hover:border-cold/40 hover:text-cold"
                    >
                      Race the bot <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )}

              {result && echoOpen && (
                <RunEcho
                  mode="solo"
                  title={result.accuracy > 60 ? 'Run complete!' : 'Keep going'}
                  summary={
                    result.accuracy > 60
                      ? 'Free play · unranked'
                      : 'Under 60% accuracy — slow down a little and try again.'
                  }
                  stats={result}
                  variant={result.accuracy > 60 ? 'win' : 'loss'}
                  actions={[
                    { label: 'Try again', onClick: again, variant: 'primary' },
                    ...(mode === 'time' || mode === 'words'
                      ? [{ label: 'New text', onClick: newText }]
                      : []),
                    { label: 'New setup', onClick: newSetup },
                  ]}
                  onClose={() => setEchoOpen(false)}
                />
              )}
            </section>
          )}
        </div>
      </main>
      {drillOpen && <DrillModal onClose={() => setDrillOpen(false)} />}
    </AppFrame>
  )
}

function Stat({
  label,
  value,
  accent = false,
  danger = false,
}: {
  label: string
  value: string
  accent?: boolean
  danger?: boolean
}) {
  return (
    <div className={`rounded-xl border bg-panel/65 px-3 py-2 sm:px-4 sm:py-3 ${danger ? 'border-err/40' : 'border-line'}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className={`mt-1 font-mono text-xl font-bold tabular sm:text-2xl ${danger ? 'text-err' : accent ? 'text-warm' : 'text-fg'}`}>
        {value}
      </p>
    </div>
  )
}

function ResultStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-line bg-ink/30 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className="mt-0.5 font-mono text-lg font-bold tabular text-fg">{value}</p>
    </div>
  )
}
