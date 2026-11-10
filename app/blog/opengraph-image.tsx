import { ImageResponse } from 'next/og'

export const alt = 'Keystorm field notes — Type sharper.'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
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
            Field notes
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', fontSize: 104, fontWeight: 900, letterSpacing: -5, lineHeight: 1 }}>Type sharper.</div>
          <div style={{ display: 'flex', fontSize: 30, color: '#a5adba', maxWidth: 860, lineHeight: 1.4 }}>
            Honest notes on speed, accuracy, drills, and the languages we type in.
          </div>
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
