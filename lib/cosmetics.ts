const FRAME_RINGS: Record<string, string> = {
  gold: 'ring-4 ring-amber-400/80 ring-offset-2 ring-offset-ink',
  ocean: 'ring-4 ring-sky-400/80 ring-offset-2 ring-offset-ink',
  ember: 'ring-4 ring-orange-500/80 ring-offset-2 ring-offset-ink',
  aurora:
    'ring-4 ring-fuchsia-400/70 ring-offset-2 ring-offset-ink shadow-[0_0_26px_rgba(217,70,239,0.35)]',
}

export function frameRingClass(frame: string | null | undefined): string {
  return frame ? FRAME_RINGS[frame] ?? '' : ''
}
