'use client'

import { loadUserSettings, updateUserSettings } from '@/lib/user-settings'

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext }

const SAMPLE_URLS = {
  'alpaca-1': '/sounds/alpaca-1.wav',
  'alpaca-2': '/sounds/alpaca-2.wav',
  'alpaca-3': '/sounds/alpaca-3.wav',
  'alpaca-4': '/sounds/alpaca-4.wav',
  'alpaca-5': '/sounds/alpaca-5.wav',
  'alpaca-space': '/sounds/alpaca-space.wav',
  'alpaca-backspace': '/sounds/alpaca-backspace.wav',
  'alpaca-release': '/sounds/alpaca-release.wav',
  'finish-celebration': '/sounds/finish-celebration.wav',
  'reward-notify': '/sounds/reward-notify.wav',
} as const

type SoundName = keyof typeof SAMPLE_URLS
const GENERIC_KEYS: SoundName[] = ['alpaca-1', 'alpaca-2', 'alpaca-3', 'alpaca-4', 'alpaca-5']

let context: AudioContext | null = null
let master: GainNode | null = null
let loading: Promise<void> | null = null
const buffers = new Map<SoundName, AudioBuffer>()

function ensureContext() {
  if (typeof window === 'undefined') return null
  if (context) return context

  const AudioCtor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext
  if (!AudioCtor) return null

  context = new AudioCtor()
  master = context.createGain()

  const compressor = context.createDynamicsCompressor()
  compressor.threshold.value = -18
  compressor.knee.value = 26
  compressor.ratio.value = 2.5
  compressor.attack.value = 0.006
  compressor.release.value = 0.24

  master.connect(compressor)
  compressor.connect(context.destination)
  return context
}

async function loadBuffers(ctx: AudioContext) {
  if (buffers.size === Object.keys(SAMPLE_URLS).length) return
  if (loading) return loading

  loading = Promise.all(
    (Object.entries(SAMPLE_URLS) as [SoundName, string][]).map(async ([name, url]) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`Could not load ${url}`)
      buffers.set(name, await ctx.decodeAudioData(await response.arrayBuffer()))
    }),
  )
    .then(() => undefined)
    .catch(() => {
      loading = null
    })

  return loading
}

export function preloadSounds() {
  const ctx = ensureContext()
  if (ctx) void loadBuffers(ctx)
}

function audio() {
  const prefs = loadUserSettings()
  if (!prefs.soundEnabled) return null
  const ctx = ensureContext()
  if (!ctx) return null
  if (master) master.gain.value = (Math.max(0, Math.min(100, prefs.volume)) / 100) * 0.7
  if (ctx.state === 'suspended') void ctx.resume()
  void loadBuffers(ctx)
  return ctx
}

function connect(source: AudioBufferSourceNode, gainValue: number, pan = 0) {
  const ctx = audio()
  if (!ctx || !master) return false
  const gain = ctx.createGain()
  gain.gain.value = gainValue
  source.connect(gain)

  if (pan !== 0) {
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    gain.connect(panner)
    panner.connect(master)
  } else {
    gain.connect(master)
  }
  return true
}

function playSample(name: SoundName, gain = 1, rate = 1, pan = 0) {
  const ctx = audio()
  if (!ctx) return
  const buffer = buffers.get(name)
  if (!buffer) return
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate
  if (connect(source, gain, pan)) source.start()
}

export function setSoundEnabled(value: boolean) {
  updateUserSettings({ soundEnabled: value })
}

function playWrongKeySound() {
  playSample('alpaca-release', 0.82, 0.84, -0.04)
  window.setTimeout(() => playSample('alpaca-release', 0.66, 0.68, 0.04), 42)
}

export function playKeySound(kind: 'key' | 'space' | 'backspace' | 'error' = 'key') {
  if (!loadUserSettings().keyboardSounds) return

  if (kind === 'error') {
    playWrongKeySound()
    return
  }

  if (kind === 'space') {
    playSample('alpaca-space', 0.96 + Math.random() * 0.08, 1, (Math.random() - 0.5) * 0.05)
    return
  }

  if (kind === 'backspace') {
    playSample('alpaca-backspace', 0.94 + Math.random() * 0.08, 1, (Math.random() - 0.5) * 0.06)
    return
  }

  playSample(GENERIC_KEYS[Math.floor(Math.random() * GENERIC_KEYS.length)], 0.96 + Math.random() * 0.08, 1, (Math.random() - 0.5) * 0.1)
}

export function playKeyReleaseSound() {
  if (!loadUserSettings().keyboardSounds) return
  playSample('alpaca-release', 0.95 + Math.random() * 0.08, 1, (Math.random() - 0.5) * 0.08)
}

export function playFinishSound() {
  if (!loadUserSettings().finishSounds) return
  playSample('finish-celebration', 0.9)
}

export function playRewardSound() {
  if (!loadUserSettings().finishSounds) return
  playSample('reward-notify', 0.9)
}

/** A short descending "aww" for runs that miss the accuracy gate. */
export function playLoseSound() {
  if (!loadUserSettings().finishSounds) return
  const ctx = audio()
  const out = master
  if (!ctx || !out) return

  const now = ctx.currentTime
  const notes = [392, 329.63, 261.63]
  notes.forEach((freq, i) => {
    const start = now + i * 0.17
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, start)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, start + 0.26)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)
    osc.connect(gain)
    gain.connect(out)
    osc.start(start)
    osc.stop(start + 0.34)
  })
}
