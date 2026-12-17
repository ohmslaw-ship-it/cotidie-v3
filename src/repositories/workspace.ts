import { invoke, isTauri } from '@tauri-apps/api/core'
import { initialize } from './notes'
import type { Workspace } from '../types/workspace'

export async function initializeStorage() {
  if (isTauri()) await invoke('initialize_storage')
}

export async function loadWorkspace(): Promise<Workspace> {
  if (isTauri())
    return {
      items: [],
      ...(await initialize()),
      preferences: await invoke<[number, string, number]>('calendar_preferences'),
    }
  if (import.meta.env.DEV && import.meta.env.VITE_EMPTY !== '1') {
    const { sampleWorkspace } = await import('../dev/fixtures')
    return sampleWorkspace(new Date())
  }
  return { items: [] }
}

export async function saveWeekStart(start: number) {
  if (isTauri()) await invoke('set_week_start', { start })
}
export async function saveDailyPrompt(day: string, index: number) {
  if (isTauri()) await invoke('set_daily_prompt', { day, index })
}
