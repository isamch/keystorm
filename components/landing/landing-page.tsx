'use client'

import { Hero } from './hero'
import { TypingDemo } from './typing-demo'
import { Reveal } from './reveal'
import { EventBanner } from '@/components/events/event-banner'
import { TopBar } from '@/components/TopBar'
import {
  ArenaSection,
  CoachSection,
  DailySection,
  FinalCta,
  LandingFooter,
  LanguagesSection,
  LeaderboardSection,
  Pillars,
  ScriptMarquee,
} from './sections'

export function LandingPage() {
  return (
    <div className="relative min-h-dvh text-fg">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
        <div className="landing-ambient absolute inset-0" />
        <div className="landing-dots absolute inset-0 opacity-50" />
        <div className="landing-aurora absolute left-1/2 top-[-18%] h-[620px] w-[1100px] rounded-full blur-[110px]" />
        <div className="landing-noise absolute inset-0" />
      </div>

      <div className="relative z-10">
        <TopBar active="play" />
        <EventBanner />
        <main>
          <Hero />
          <ScriptMarquee />

          <section className="relative overflow-hidden border-b border-line px-5 py-20 sm:px-8 sm:py-28">
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-warm/[0.05] blur-[90px]" />
            <div className="mx-auto w-full max-w-3xl">
              <Reveal className="text-center">
                <p className="flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-warm">
                  <span className="h-px w-6 bg-warm/60" />
                  Try it now
                  <span className="h-px w-6 bg-warm/60" />
                </p>
                <h2 className="mt-4 text-3xl font-black tracking-tight text-balance sm:text-5xl">
                  This is the actual typing engine.
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-dim">
                  Not a video, not a mock. The same grapheme-accurate engine that scores every ranked duel, right here in
                  your browser.
                </p>
              </Reveal>
              <Reveal delay={0.1} className="mt-10">
                <TypingDemo />
              </Reveal>
            </div>
          </section>

          <Pillars />
          <DailySection />
          <CoachSection />
          <LanguagesSection />
          <LeaderboardSection />
          <ArenaSection />
          <FinalCta />
        </main>
        <LandingFooter />
      </div>
    </div>
  )
}
