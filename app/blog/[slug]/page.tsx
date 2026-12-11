import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, Clock3, UserRound } from 'lucide-react'

import { CosmicBackdrop } from '@/components/CosmicBackdrop'
import { EventBanner } from '@/components/events/event-banner'
import { TopBar } from '@/components/TopBar'
import { ArticleBody } from '@/components/blog/article-body'
import { BlogFooter } from '@/components/blog/blog-chrome'
import { BLOG_POSTS, getPost, getRelatedPosts, headingId } from '@/lib/blog'
import { SITE_NAME, SITE_URL } from '@/lib/site'

type Params = { slug: string }

export function generateStaticParams(): Params[] {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) return { title: 'Article not found — Keystorm' }

  return {
    title: `${post.title} | Keystorm field notes`,
    description: post.description,
    keywords: post.keywords,
    authors: [{ name: post.author }],
    alternates: { canonical: `${SITE_URL}/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      url: `${SITE_URL}/blog/${post.slug}`,
      siteName: SITE_NAME,
      type: 'article',
      publishedTime: post.date,
      modifiedTime: post.updated,
      authors: [post.author],
      tags: post.keywords,
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
    },
  }
}

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) notFound()

  const related = getRelatedPosts(post.slug, 2)
  const headings = post.blocks.filter((block) => block.type === 'heading') as { type: 'heading'; text: string }[]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.updated,
    author: { '@type': 'Person', name: post.author },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}/blog/${post.slug}` },
    keywords: post.keywords.join(', '),
    articleSection: post.category,
    wordCount: post.blocks.reduce((count, block) => {
      if (block.type === 'paragraph') return count + block.text.split(/\s+/).length
      if (block.type === 'list') return count + block.items.join(' ').split(/\s+/).length
      if (block.type === 'quote') return count + block.text.split(/\s+/).length
      return count
    }, 0),
  }

  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Field notes', item: `${SITE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: `${SITE_URL}/blog/${post.slug}` },
    ],
  }

  return (
    <div className="relative min-h-dvh text-fg">
      <CosmicBackdrop active="play" />
      <div className="relative z-10">
        <TopBar active="play" />
        <EventBanner />
        <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm text-mute transition-colors hover:text-fg">
            <ArrowLeft className="h-4 w-4" />
            All field notes
          </Link>

          <header className="mt-7 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
              <span className="rounded-full border border-warm/30 bg-warm/[0.06] px-3 py-1 font-semibold text-warm">{post.category}</span>
              <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> {post.readingTime} min read</span>
              <span className="h-1 w-1 rounded-full bg-faint" />
              <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" /> {post.author}</span>
            </div>
            <h1 className="mt-5 text-4xl font-black tracking-[-0.035em] text-balance sm:text-6xl">{post.title}</h1>
            <p className="mt-4 text-base leading-relaxed text-dim sm:text-lg">{post.description}</p>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-mute">
              Published {formatDate(post.date)} · Updated {formatDate(post.updated)}
            </p>
          </header>

          <div className="mt-8 overflow-hidden rounded-2xl border border-line">
            <img src={post.cover} alt="" className="aspect-[16/7] w-full object-cover" />
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
            <article className="min-w-0">
              <ArticleBody blocks={post.blocks} />
            </article>

            <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
              <nav className="rounded-xl border border-line bg-panel/65 p-4" aria-label="On this page">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-mute">On this page</p>
                <ul className="mt-3 space-y-2">
                  {headings.map((heading) => (
                    <li key={heading.text}>
                      <a href={`#${headingId(heading.text)}`} className="text-sm leading-snug text-dim transition-colors hover:text-warm">
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="rounded-xl border border-line bg-panel/65 p-4">
                <p className="text-sm font-bold">Try it in 60 seconds</p>
                <p className="mt-1 text-xs leading-relaxed text-mute">No rating. No signup. Just your hands and the text.</p>
                <Link href="/play/free-play" className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink">
                  Start free play <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </aside>
          </div>

          {related.length > 0 && (
            <section className="mt-14 border-t border-line pt-8">
              <div className="flex items-end justify-between gap-3">
                <h2 className="text-2xl font-black tracking-tight">Keep reading</h2>
                <Link href="/blog" className="text-xs font-semibold text-warm">All notes</Link>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {related.map((item) => (
                  <Link key={item.slug} href={`/blog/${item.slug}`} className="group flex items-center gap-4 rounded-xl border border-line bg-panel/65 p-4 transition-colors hover:border-warm/35">
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg">
                      <img src={item.cover} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">{item.category}</p>
                      <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug">{item.title}</p>
                    </div>
                    <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </main>
        <BlogFooter />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
    </div>
  )
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })
}
