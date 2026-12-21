import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Prefs } from '../features/settings/model'
export type Profile = { revision: number; values: unknown; tray: boolean }
export type StorageInfo = { folder: string; database: number; journals: number }
export const native = isTauri()
export const desktopInfo = () => invoke<[string, string | null]>('desktop_info')
export const readProfile = (): Promise<Profile> =>
  native ? invoke('read_profile') : Promise.resolve({ revision: 0, values: null, tray: false })
export const writeProfile = (revision: number, values: Prefs, week?: number) =>
  native
    ? invoke<number>('write_profile', { revision, values, week })
    : Promise.resolve(revision + 1)
export const storageInfo = () => invoke<StorageInfo>('storage_info')
export const openFolder = () => invoke('open_folder')
export const registration = (enabled?: boolean) => invoke<boolean>('registration', { enabled })
export const notifyJournal = (day: string, at: string) => invoke('notify_journal', { day, at })
