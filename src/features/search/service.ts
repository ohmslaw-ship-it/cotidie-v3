import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Session } from '../notes/session'
import { filenames } from '../../repositories/search'
import { native } from '../../repositories/settings'
import type { Note } from '../../repositories/notes'
import { SearchIndex, empty, keyOf, type Source, type Page } from './index'
import type { Request } from './query'
import type { Reply, Message } from './worker'

export class Service {
  private worker?: Worker
  private fallback?: SearchIndex
  private jobs = new Map<number, (page?: Page) => void>()
  private ticket = 0
  private generation = 0
  private listeners = new Set<() => void>()
  private status = { epoch: 0, partial: true, failed: false }
  private waiting = new Map<string, Source>()
  private pending = new Map<string, Note>()
  private invalid = new Map<string, number>()
  private files = new Map<string, string[]>()
  private fetching = false
  private timer?: number

  private last = 0
  sources = new Map<string, Source>()
  getFiles = (n: Note) => n.files ?? this.files.get(n.id)
  snapshot = () => this.status
  subscribe = (f: () => void) => {
    this.listeners.add(f)
    return () => {
      this.listeners.delete(f)
    }
  }
  private publish = (failed = false) => {
    this.status = {
      epoch: this.status.epoch + 1,
      failed: this.status.failed || failed,
      partial: !!(this.waiting.size || this.pending.size),
    }
    this.listeners.forEach((f) => f())
    this.last = Date.now()
  }
  start(session: Session) {
    this.status = { ...this.status, failed: false }
    if (typeof Worker === 'undefined') this.fallback = new SearchIndex()
    else {
      try {
        this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
        this.worker.onmessage = ({ data }: MessageEvent<Reply>) => {
          this.jobs.get(data.ticket)?.(data.result)
          this.jobs.delete(data.ticket)
          if (data.failed && !this.status.failed) this.publish(true)
        }
        this.worker.onerror = () => {
          this.worker?.terminate()
          this.worker = undefined
          this.jobs.forEach((f) => f())
          this.jobs.clear()
          this.publish(true)
        }
      } catch {
        this.publish(true)
      }
    }
    let prev: Pick<ReturnType<Session['snapshot']>, 'notes' | 'catalog'> | undefined
    const update = () => {
      const state = session.snapshot()
      if (prev?.notes === state.notes && prev.catalog === state.catalog) return
      prev = { notes: state.notes, catalog: state.catalog }
      const next = new Map<string, Source>()
      for (const n of state.notes)
        if (n.status !== 'trash' && this.invalid.get(keyOf(n)) !== n.revision) next.set(keyOf(n), n)
      for (const tag of state.catalog.tags)
        if (!tag.deleted && this.invalid.get(keyOf(tag)) !== state.catalog.version)
          next.set(keyOf(tag), tag)
      const remove: string[] = []
      for (const [key, old] of this.sources)
        if (!next.has(key) || next.get(key) !== old) {
          remove.push(key)
          this.waiting.delete(key)
          this.pending.delete(key)
          if (
            'status' in old &&
            (!next.has(key) || old.revision !== (next.get(key) as Note).revision)
          )
            this.files.delete(old.id)
        }
      for (const [key, n] of next)
        if (this.sources.get(key) !== n) {
          this.waiting.set(key, n)
          if (native && 'status' in n && !this.getFiles(n)) this.pending.set(key, n)
        }
      this.sources = next
      this.batch(remove)
      void this.fetchFiles()
      this.publish()
    }
    update()
    const stop = session.subscribe(update)
    return () => {
      stop()
      this.generation++
      this.worker?.terminate()
      this.worker = undefined
      this.fallback = undefined
      this.fetching = false
      clearTimeout(this.timer)
      this.jobs.clear()
      this.sources.clear()
      this.waiting.clear()
      this.pending.clear()
      this.files.clear()
      this.invalid.clear()
    }
  }
  private send(message: Extract<Message, { put: Source[] }>) {
    this.worker?.postMessage(message)
    if (this.fallback) {
      for (const key of message.remove) this.fallback.remove(key)
      for (const key of message.withoutFiles ?? []) this.fallback.noFiles(key)
      for (const n of message.put)
        try {
          this.fallback.put(n)
        } catch {
          this.publish(true)
        }
    }
  }
  private progress() {
    if ((!this.waiting.size && !this.pending.size) || Date.now() - this.last > 300) this.publish()
  }
  private batch(remove: string[]) {
    clearTimeout(this.timer)
    const put: Source[] = []
    let bytes = 0
    for (const [key, n] of this.waiting) {
      this.waiting.delete(key)
      if ('status' in n) {
        bytes += n.text?.length ?? 0
        put.push({ ...n, files: this.getFiles(n) })
      } else put.push({ ...n, documents: [] })
      if (put.length >= 256 || bytes > 500000) break
    }
    this.send({ remove, put })
    if (this.waiting.size)
      this.timer = window.setTimeout(() => {
        this.batch([])
        this.progress()
      }, 0)
  }
  private async fetchFiles() {
    if (this.fetching) return
    const generation = this.generation
    this.fetching = true
    while (this.pending.size) {
      const notes: Note[] = []
      for (const n of this.pending.values()) {
        notes.push(n)
        if (notes.length === 32) break
      }
      const names = await filenames(notes).catch(() => [])
      if (generation !== this.generation) return
      const put: Note[] = []
      const withoutFiles: string[] = []
      let failed = false
      notes.forEach((n, i) => {
        const key = keyOf(n)
        if (this.pending.get(key) !== n) return
        this.pending.delete(key)
        const files = names[i]
        if (!files) {
          failed = true
          return
        }
        this.files.set(n.id, files)
        if (!this.waiting.has(key)) {
          if (files.length) put.push({ ...n, files })
          else withoutFiles.push(key)
        }
      })
      this.send({ put, remove: [], withoutFiles })
      if (failed && !this.status.failed) this.publish(true)
      else this.progress()
    }
    this.fetching = false
  }
  unavailable(n: Source, version: number) {
    const key = keyOf(n)
    this.invalid.set(key, 'status' in n ? n.revision : version)
    this.pending.delete(key)
    this.waiting.delete(key)
    if ('status' in n) this.files.delete(n.id)
    this.sources.delete(key)
    this.send({ remove: [key], put: [] })
    this.publish(true)
  }
  query(request: Request, done: (page?: Page) => void) {
    const ticket = ++this.ticket
    if (this.fallback) done(this.fallback.search(request))
    else if (!this.worker) done()
    else {
      this.jobs.set(ticket, done)
      this.worker.postMessage({ request, ticket })
    }
    return () => {
      this.jobs.delete(ticket)
    }
  }
}

export function useResults(service: Service, request: Request, enabled = true) {
  const status = useSyncExternalStore(service.subscribe, service.snapshot)
  const [response, set] = useState<{ request: Request; epoch: number; page?: Page }>()
  useEffect(() => {
    if (!enabled) return
    let stop: (() => void) | undefined
    const run = () => {
      stop = service.query(request, (page) => set({ request, epoch: status.epoch, page }))
    }
    const timer = typeof Worker === 'undefined' ? (run(), undefined) : window.setTimeout(run, 30)
    return () => {
      clearTimeout(timer)
      stop?.()
    }
  }, [service, request, status.epoch, enabled])
  const loading = response?.request !== request || response.epoch !== status.epoch
  return {
    ...(loading ? empty : (response.page ?? empty)),
    loading,
    partial: status.partial,
    failed: status.failed || (!loading && !response.page),
  }
}
