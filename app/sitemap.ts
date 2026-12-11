import type { MetadataRoute } from 'next'

import { BLOG_POSTS } from '@/lib/blog'
import { SITE_URL } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = ['', '/play', '/play/free-play', '/play/daily', '/play/duel', '/play/battle-royale', '/play/rooms', '/leaderboard', '/blog', '/events']
  const now = new Date()

  return [
    ...staticRoutes.map((route) => ({
      url: `${SITE_URL}${route}`,
      lastModified: now,
      changeFrequency: route === '' || route === '/blog' ? ('weekly' as const) : ('monthly' as const),
      priority: route === '' ? 1 : route === '/play' || route === '/play/free-play' ? 0.9 : 0.7,
    })),
    ...BLOG_POSTS.map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: new Date(post.updated),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ]
}
