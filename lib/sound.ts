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

function eventAudio() {
  if (!loadUserSettings().eventSounds) return null
  return audio()
}

function playToneSequence(
  notes: { freq: number; at: number; duration: number; gain?: number; type?: OscillatorType }[],
) {
  const ctx = eventAudio()
  if (!ctx) return
  const out = master
  if (!out) return
  const now = ctx.currentTime

  notes.forEach(({ freq, at, duration, gain = 0.1, type = 'sine' }) => {
    const start = now + at
    const osc = ctx.createOscillator()
    const envelope = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.018)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(envelope)
    envelope.connect(out)
    osc.start(start)
    osc.stop(start + duration + 0.02)
  })
}

export function playNotificationSound() {
  playToneSequence([
    { freq: 880, at: 0, duration: 0.32, gain: 0.075, type: 'sine' },
    { freq: 1108.73, at: 0.08, duration: 0.36, gain: 0.06, type: 'sine' },
    { freq: 1318.51, at: 0.17, duration: 0.42, gain: 0.05, type: 'sine' },
  ])
}

export function playClaimSound() {
  playToneSequence([
    { freq: 523.25, at: 0, duration: 0.24, gain: 0.085, type: 'triangle' },
    { freq: 659.25, at: 0.075, duration: 0.26, gain: 0.09, type: 'triangle' },
    { freq: 783.99, at: 0.15, duration: 0.3, gain: 0.095, type: 'triangle' },
    { freq: 1046.5, at: 0.225, duration: 0.38, gain: 0.085, type: 'sine' },
    { freq: 1567.98, at: 0.3, duration: 0.24, gain: 0.035, type: 'sine' },
  ])
}

export function playJoinSound() {
  playToneSequence([
    { freq: 293.66, at: 0, duration: 0.22, gain: 0.08, type: 'triangle' },
    { freq: 392, at: 0.08, duration: 0.24, gain: 0.085, type: 'triangle' },
    { freq: 523.25, at: 0.16, duration: 0.32, gain: 0.09, type: 'triangle' },
  ])
}

export function playReadySound() {
  playToneSequence([
    { freq: 659.25, at: 0, duration: 0.1, gain: 0.075, type: 'triangle' },
    { freq: 987.77, at: 0.07, duration: 0.2, gain: 0.09, type: 'triangle' },
  ])
}

export function playStartSound() {
  playToneSequence([
    { freq: 392, at: 0, duration: 0.2, gain: 0.085, type: 'triangle' },
    { freq: 523.25, at: 0.09, duration: 0.22, gain: 0.09, type: 'triangle' },
    { freq: 659.25, at: 0.18, duration: 0.26, gain: 0.095, type: 'triangle' },
    { freq: 783.99, at: 0.27, duration: 0.42, gain: 0.09, type: 'sine' },
  ])
}

export function playCountdownSound(step: number) {
  if (step <= 0) {
    playToneSequence([
      { freq: 523.25, at: 0, duration: 0.18, gain: 0.1, type: 'triangle' },
      { freq: 659.25, at: 0.07, duration: 0.2, gain: 0.1, type: 'triangle' },
      { freq: 783.99, at: 0.14, duration: 0.24, gain: 0.11, type: 'triangle' },
      { freq: 1046.5, at: 0.21, duration: 0.35, gain: 0.09, type: 'sine' },
    ])
    return
  }

  const freq = step >= 3 ? 440 : step === 2 ? 523.25 : 659.25
  playToneSequence([
    { freq, at: 0, duration: 0.16, gain: 0.105, type: 'triangle' },
    { freq: freq * 2, at: 0, duration: 0.12, gain: 0.03, type: 'sine' },
  ])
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
