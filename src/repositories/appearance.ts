import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Preferences, Theme } from '../features/appearance/model'

export async function readAppearance(): Promise<unknown> {
  if (!isTauri()) return
  return invoke('appearance_preferences')
}
export async function saveAppearance(prefs: Preferences) {
  if (isTauri()) await invoke('set_appearance', { prefs })
}
export function syncWindow(theme: Theme, system: boolean, reveal = false) {
  if (!isTauri()) return
  const background = getComputedStyle(document.documentElement)
    .getPropertyValue('--color-canvas')
    .trim()
    .slice(1)
  const rgb =
    background.length === 3
      ? background
          .split('')
          .map((c) => c + c)
          .join('')
      : background
  const channels = /^[0-9a-f]{6}$/i.test(rgb)
    ? rgb.match(/../g)!.map((channel) => parseInt(channel, 16))
    : [21, 30, 40]
  return invoke('window_appearance', {
    dark: theme === 'lunar-stillness',
    system,
    background: channels,
    reveal,
  })
}
