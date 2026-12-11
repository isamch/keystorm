import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, BookOpen, Clock3 } from 'lucide-react'

import { CosmicBackdrop } from '@/components/CosmicBackdrop'
import { EventBanner } from '@/components/events/event-banner'
import { TopBar } from '@/components/TopBar'
import { BlogFooter } from '@/components/blog/blog-chrome'
import { BLOG_CATEGORIES, BLOG_POSTS } from '@/lib/blog'
import { SITE_NAME, SITE_URL } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Field notes — typing guides, drills, and speed | Keystorm',
  description:
    'Practical writing on typing speed, accuracy, Arabic typing, drills, and the games that make practice stick. Keystorm field notes.',
  keywords: ['typing guides', 'typing speed', 'typing practice', 'Arabic typing', 'typing games'],
  alternates: { canonical: `${SITE_URL}/blog` },
  openGraph: {
    title: 'Keystorm field notes',
    description: 'Typing guides, drills, and honest notes on getting faster.',
    url: `${SITE_URL}/blog`,
    siteName: SITE_NAME,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Keystorm field notes',
    description: 'Typing guides, drills, and honest notes on getting faster.',
  },
}

export default function BlogIndexPage() {
  const [featured, ...rest] = BLOG_POSTS
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Keystorm field notes',
    description: 'Typing guides, drills, and honest notes on getting faster.',
    url: `${SITE_URL}/blog`,
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    blogPost: BLOG_POSTS.map((post) => ({
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated,
      url: `${SITE_URL}/blog/${post.slug}`,
      author: { '@type': 'Person', name: post.author },
    })),
  }

  return (
    <div className="relative min-h-dvh text-fg">
      <CosmicBackdrop active="play" />
      <div className="relative z-10">
        <TopBar active="play" />
        <EventBanner />
        <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-12 sm:px-8 sm:pt-16">
          <div className="max-w-3xl">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-warm">
              <BookOpen className="h-4 w-4" />
              Field notes
            </p>
            <h1 className="mt-4 text-5xl font-black tracking-[-0.04em] text-balance sm:text-7xl">
              Type sharper.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-dim sm:text-lg">
              Honest notes on speed, accuracy, drills, Arabic typing, and the practice habits that survive a busy week.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {BLOG_CATEGORIES.map((category) => (
              <span key={category} className="rounded-full border border-line bg-panel/60 px-3 py-1 text-xs font-semibold text-mute">
                {category}
              </span>
            ))}
          </div>

          <section className="mt-10" aria-label="Featured article">
            <Link
              href={`/blog/${featured.slug}`}
              className="group grid overflow-hidden rounded-3xl border border-line bg-panel/75 transition-colors hover:border-warm/35 md:grid-cols-[1.1fr_0.9fr]"
            >
              <div className="relative min-h-[280px] overflow-hidden md:min-h-[360px]">
                <img
                  src={featured.cover}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transform-none"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-panel/80 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-panel" />
                <span className="absolute left-4 top-4 rounded-full border border-warm/35 bg-ink/65 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-warm backdrop-blur-sm">
                  Featured · {featured.category}
                </span>
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-8">
                <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-mute">
                  <Clock3 className="h-3.5 w-3.5" />
                  {featured.readingTime} min read
                </p>
                <h2 className="mt-4 text-3xl font-black tracking-tight text-balance sm:text-4xl">{featured.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-dim">{featured.excerpt}</p>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-warm">
                  Read article <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          </section>

          <section className="mt-12" aria-labelledby="more-notes">
            <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
              <h2 id="more-notes" className="text-2xl font-black tracking-tight">More field notes</h2>
              <span className="text-xs text-mute">{rest.length} articles</span>
            </div>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-panel/70 transition-colors hover:border-fg/20"
                >
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <img
                      src={post.cover}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transform-none"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/20 to-transparent" />
                    <span className="absolute left-4 top-4 rounded-full border border-line bg-ink/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim backdrop-blur-sm">
                      {post.category}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">
                      {formatDate(post.date)} · {post.readingTime} min read
                    </p>
                    <h3 className="mt-3 text-xl font-bold tracking-tight text-balance">{post.title}</h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-dim">{post.excerpt}</p>
                    <span className="mt-auto pt-5 inline-flex items-center gap-2 text-sm font-semibold text-warm">
                      Read <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-panel/65 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-warm">Ready to test it?</p>
              <p className="mt-2 text-xl font-bold">One run tells you more than ten articles.</p>
            </div>
            <Link
              href="/play/free-play"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-warm px-5 text-sm font-bold text-warm-ink"
            >
              Start free play <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </main>
        <BlogFooter />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  )
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
}
