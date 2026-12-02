'use client'

import { useEffect } from 'react'

import { preloadSounds } from '@/lib/sound'

export function GlobalSoundLayer() {
  useEffect(() => {
    preloadSounds()
  }, [])

  return null
}
