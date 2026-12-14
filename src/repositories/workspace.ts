import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Workspace } from '../types/workspace'

export async function loadWorkspace(): Promise<Workspace> {
  if (isTauri()) await invoke('initialize_storage')
  if (import.meta.env.DEV && import.meta.env.VITE_EMPTY !== '1') {
    const { sampleWorkspace } = await import('../dev/fixtures')
    return sampleWorkspace(new Date())
  }
  return { items: [] }
}
