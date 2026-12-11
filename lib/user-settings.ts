'use client'

import { useCallback, useEffect, useState } from 'react'

export type UserSettings = {
  soundEnabled: boolean
  volume: number
  keyboardSounds: boolean
  finishSounds: boolean
  eventSounds: boolean
  showKeyboard: boolean
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  soundEnabled: true,
  volume: 72,
  keyboardSounds: true,
  finishSounds: true,
  eventSounds: true,
  showKeyboard: true,
}

const SETTINGS_KEY = 'keystorm:user-settings:v1'
export const USER_SETTINGS_EVENT = 'keystorm:user-settings'

export function loadUserSettings(): UserSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_USER_SETTINGS }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_USER_SETTINGS }
    const saved = JSON.parse(raw) as Partial<UserSettings>
    return {
      soundEnabled: saved.soundEnabled ?? DEFAULT_USER_SETTINGS.soundEnabled,
      volume: Math.max(0, Math.min(100, Number(saved.volume ?? DEFAULT_USER_SETTINGS.volume))),
      keyboardSounds: saved.keyboardSounds ?? DEFAULT_USER_SETTINGS.keyboardSounds,
      finishSounds: saved.finishSounds ?? DEFAULT_USER_SETTINGS.finishSounds,
      eventSounds: saved.eventSounds ?? DEFAULT_USER_SETTINGS.eventSounds,
      showKeyboard: saved.showKeyboard ?? DEFAULT_USER_SETTINGS.showKeyboard,
    }
  } catch {
    return { ...DEFAULT_USER_SETTINGS }
  }
}

export function saveUserSettings(settings: UserSettings) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    window.dispatchEvent(new CustomEvent(USER_SETTINGS_EVENT))
  } catch {}
}

export function updateUserSettings(patch: Partial<UserSettings>) {
  const next = { ...loadUserSettings(), ...patch }
  saveUserSettings(next)
  return next
}

export function useUserSettings() {
  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings())

  useEffect(() => {
    const sync = () => setSettings(loadUserSettings())
    window.addEventListener(USER_SETTINGS_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(USER_SETTINGS_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const update = useCallback((patch: Partial<UserSettings>) => {
    setSettings(updateUserSettings(patch))
  }, [])

  const reset = useCallback(() => {
    setSettings({ ...DEFAULT_USER_SETTINGS })
    saveUserSettings(DEFAULT_USER_SETTINGS)
  }, [])

  return { settings, update, reset }
}
