import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Swords } from 'lucide-react'

import { Wordmark } from '@/components/TopBar'
import { BLOG_POSTS } from '@/lib/blog'

export function BlogFooter() {
  return (
    <footer className="border-t border-line bg-ink/40 px-5 py-10 sm:px-8">
      <div className="mx-auto grid w-full max-w-6xl gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Wordmark />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-mute">
            Field notes on typing speed, accuracy, practice design, and the languages we type in.
          </p>
        </div>
        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-mute">Read</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {BLOG_POSTS.slice(0, 3).map((post) => (
              <li key={post.slug}>
                <Link href={`/blog/${post.slug}`} className="text-dim transition-colors hover:text-fg">
                  {post.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-mute">Play</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/play/free-play" className="text-dim transition-colors hover:text-fg">Free play</Link></li>
            <li><Link href="/play/duel" className="text-dim transition-colors hover:text-fg">Casual duel</Link></li>
            <li><Link href="/play/battle-royale" className="text-dim transition-colors hover:text-fg">Battle Royale</Link></li>
            <li><Link href="/play/daily" className="text-dim transition-colors hover:text-fg">Daily Gauntlet</Link></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-8 flex w-full max-w-6xl flex-col gap-2 border-t border-line pt-5 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
        <span>© 2026 Keystorm</span>
        <Link href="/play" className="inline-flex items-center gap-1.5 transition-colors hover:text-fg">
          Enter the arena <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </footer>
  )
}

export function BlogCta() {
  return (
    <div className="not-prose my-8 overflow-hidden rounded-2xl border border-warm/25 bg-panel p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-warm">
            <Swords className="h-4 w-4" />
            Put it into practice
          </p>
          <p className="mt-2 text-base font-bold text-fg">A 60-second run is the fastest feedback loop.</p>
          <p className="mt-1 text-sm text-mute">Free play, no rating, no signup.</p>
        </div>
        <Link
          href="/play/free-play"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-warm px-4 text-sm font-bold text-warm-ink"
        >
          Start free play <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  )
}
