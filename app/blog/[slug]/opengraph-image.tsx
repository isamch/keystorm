import { ImageResponse } from 'next/og'

import { getPost } from '@/lib/blog'

export const alt = 'Keystorm field notes article'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = getPost(slug)
  const title = post?.title ?? 'Keystorm field notes'
  const category = post?.category ?? 'Field notes'

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0b0d12',
          padding: 72,
          color: '#f7f8fa',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 900, letterSpacing: -1 }}>
            Key<span style={{ color: '#ffb224', fontStyle: 'italic' }}>storm</span>
          </div>
          <div style={{ display: 'flex', marginLeft: 'auto', fontSize: 18, color: '#ffb224', letterSpacing: 3, textTransform: 'uppercase' }}>
            {category}
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: title.length > 62 ? 62 : 82, fontWeight: 900, letterSpacing: -3, lineHeight: 1.05, maxWidth: 1020 }}>
          {title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 20, color: '#a5adba' }}>
          <div style={{ display: 'flex', height: 3, width: 56, background: '#ffb224' }} />
          keystorm.isamchajia.dev/blog
        </div>
      </div>
    ),
    size,
  )
}
