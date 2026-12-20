import { SearchIndex, type Source, type Page } from './index'
import type { Request } from './query'

export type Message =
  | { remove: string[]; put: Source[]; withoutFiles?: string[] }
  | { ticket: number; request: Request }
export type Reply = { ticket: number; result?: Page; failed: boolean }
const index = new SearchIndex()
let failed = false
self.onmessage = ({ data }: MessageEvent<Message>) => {
  if ('put' in data) {
    for (const key of data.remove) index.remove(key)
    for (const key of data.withoutFiles ?? []) index.noFiles(key)
    for (const row of data.put) {
      try {
        index.put(row)
      } catch {
        failed = true
      }
    }
    self.postMessage({ ticket: 0, failed })
    return
  }
  const { ticket, request } = data
  try {
    self.postMessage({ ticket, result: index.search(request), failed })
  } catch {
    self.postMessage({ ticket, failed: true })
  }
}
