import { invoke, isTauri } from '@tauri-apps/api/core'

export async function initCaption() {
  if (!isTauri()) return false
  return invoke<boolean>('init_caption', {
    forcedColors: matchMedia('(forced-colors: active)').matches,
  })
}

export function captionAction(action: 'minimize' | 'toggle' | 'close' | 'drag' | 'menu') {
  return invoke<void>('caption_action', { action })
}

export function captionState(blocked: boolean) {
  return invoke<boolean>('caption_state', { blocked })
}
