import type { CSSProperties } from 'react'

import type { NavKey } from '@/lib/types'

const ACCENTS: Record<NavKey, { a: string; b: string }> = {
  play: { a: '#ffb020', b: '#3da9fc' },
  daily: { a: '#ffb020', b: '#ff7a00' },
  duel: { a: '#ffb020', b: '#3da9fc' },
  rooms: { a: '#3da9fc', b: '#ffb020' },
  arena: { a: '#ff7a00', b: '#ff5a5f' },
  leaderboard: { a: '#3da9fc', b: '#7c5cff' },
  profile: { a: '#ffb020', b: '#3ddc97' },
  admin: { a: '#ffb020', b: '#ff5a5f' },
  store: { a: '#3ddc97', b: '#ffb020' },
}

type Props = {
  active: NavKey
  quiet?: boolean
}

/** CSS-only cosmic scene: no canvas, no WebGL, and every layer is decorative. */
export function CosmicBackdrop({ active, quiet = false }: Props) {
  const accent = ACCENTS[active] ?? ACCENTS.play
  const style = {
    '--cosmic-a': accent.a,
    '--cosmic-b': accent.b,
  } as CSSProperties

  return (
    <div
      className={`cosmic-backdrop ${quiet ? 'cosmic-quiet' : ''}`}
      style={style}
      aria-hidden="true"
    >
      <div className="cosmic-base" />
      <div className="cosmic-nebula cosmic-nebula-a" />
      <div className="cosmic-nebula cosmic-nebula-b" />
      <div className="cosmic-stars cosmic-stars-a" />
      <div className="cosmic-stars cosmic-stars-b" />
      <div className="cosmic-stars cosmic-stars-c" />
      <svg className="cosmic-orbit" viewBox="0 0 1200 800" fill="none">
        <ellipse cx="600" cy="400" rx="510" ry="205" stroke="var(--cosmic-a)" strokeOpacity="0.16" strokeWidth="1" transform="rotate(-18 600 400)" />
        <ellipse cx="600" cy="400" rx="420" ry="140" stroke="var(--cosmic-b)" strokeOpacity="0.12" strokeWidth="1" transform="rotate(24 600 400)" />
        <ellipse cx="600" cy="400" rx="300" ry="90" stroke="var(--cosmic-a)" strokeOpacity="0.1" strokeWidth="1" strokeDasharray="2 14" transform="rotate(-38 600 400)" />
        <circle cx="1032" cy="272" r="3" fill="var(--cosmic-a)" fillOpacity="0.7" />
        <circle cx="192" cy="520" r="2" fill="var(--cosmic-b)" fillOpacity="0.65" />
      </svg>
      <div className="cosmic-shooting cosmic-shooting-a" />
      <div className="cosmic-shooting cosmic-shooting-b" />
      <div className="landing-noise absolute inset-0" />
    </div>
  )
}
