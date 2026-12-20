import { settings } from '../settings/store'
import { native } from '../../repositories/settings'
import { retention } from '../../repositories/recovery'
import { candidates, type Retention } from '../archive/retention'
import { label } from '../../components/ui/dates'
import type { Node } from '@tiptap/pm/model'
import { Autosave, type SaveState } from '../../components/editor/autosave'
import type { JSONContent } from '@tiptap/core'
const editorModel = () => import('../../components/editor/document')
import {
  repository,
  type JournalMetadata,
  type Note,
  type Repository,
} from '../../repositories/notes'
import type { Action } from '../../repositories/recovery'
import type { Workspace } from '../../types/workspace'

import { localDate } from '../../components/ui/dates'
import { editorUpdate, fromItems, project, type Catalog, type Change } from '../tags/tags'
type Draft = { note: Note; doc: Node }
type State = {
  retention: NonNullable<Workspace['retention']>
  catalog: Catalog
  notes: Note[]
  draft?: Draft
  status: SaveState
  importing: boolean
  advice?: string
  error?: string
  busy: boolean
}
export class Session {
  private state: State
  private listeners = new Set<() => void>()
  private imports?: Promise<void>
  private importFailures = 0
  track = (work: () => Promise<void>) => {
    const id = this.state.draft?.note.id
    if (!id || this.state.busy) return
    const pending = (this.imports ?? Promise.resolve())
      .then(async () => {
        if (this.state.draft?.note.id !== id) throw Error()
        await work()
      })
      .catch(() => {
        this.importFailures++
        this.report(
          'File not inserted. Check that the file is readable, up to 8 MiB, and attachments total at most 12 MiB. Try inserting it again.',
        )
      })
      .then(() => {
        if (this.imports === pending) {
          this.imports = undefined
          this.set({ importing: false })
        }
      })
    this.imports = pending
    this.set({ importing: true })
  }
  private queue = Promise.resolve()
  private recover = false
  private saver = new Autosave<Draft>(
    async (draft) => {
      const { serialize } = await editorModel()
      const { content, text } = serialize(draft.doc)
      if (this.recover) {
        const now = Date.now()
        const note = await this.commit(
          {
            ...draft.note,
            id: crypto.randomUUID(),
            revision: 0,
            created: now,
            modified: now,
            text,
          },
          content,
        )
        this.set({ draft: { note, doc: draft.doc } })
        return
      }
      const latest = this.state.notes.find((n) => n.id === draft.note.id)
      if (latest?.status !== 'active') throw Error()
      const note = await this.commit({ ...draft.note, text, revision: latest.revision }, content)
      if (this.state.draft === draft) this.set({ draft: { ...draft, note } })
    },
    (status, advice) => {
      if (this.state.status !== status) this.set({ status, advice })
    },
  )
  constructor(
    data: Workspace,
    private repo: Repository | undefined = repository(data.items),
  ) {
    const catalog = data.catalog ?? fromItems(data.notes ?? data.items)
    this.state = {
      retention: data.retention ?? 0,
      catalog,
      status: 'saved',
      importing: false,
      busy: false,
      notes:
        data.notes ??
        data.items.map((i) => ({
          id: i.id,
          calendarDate: i.kind === 'Notes' ? i.date : undefined,
          journal:
            i.kind === 'Journal'
              ? { date: i.date ?? localDate(new Date(i.created)), dismissed: false }
              : undefined,
          title: i.title,
          created: i.created,
          modified: i.modified,
          revision: 1,
          tags: i.tags,
          favorite: !!i.favorite,
          text: i.text ?? i.preview,
          files: [],
          status: 'active',
          notebook: '',
          folder: '',
        })),
    }
    if (data.catalog) this.state.notes = project(this.state.notes, catalog)
  }
  organize = async (change: Change) => {
    this.requireClean()
    if (!this.repo?.change) throw 'Open the Windows app to organize tags.'
    const catalog = await this.repo.change(this.state.catalog, change)
    const notes = project(this.state.notes, catalog)
    const current = this.state.draft
    const draft = current
      ? { ...current, note: notes.find((n) => n.id === current.note.id)! }
      : undefined
    this.set({ notes, catalog, draft })
  }
  snapshot = () => this.state
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  private set(patch: Partial<State>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((fn) => fn())
  }
  private async commit(note: Note, content: JSONContent) {
    if (!this.repo) throw Error()
    const current = this.state.catalog
    const update = editorUpdate(
      current,
      note,
      this.state.notes.find((n) => n.id === note.id),
    )
    const result = await this.repo.save(note, content, update, current)
    const [revision, catalog] = typeof result === 'number' ? [result, null] : result
    const files: string[] = []
    function collect(node: JSONContent) {
      if (node.type === 'media' && typeof node.attrs?.name === 'string') files.push(node.attrs.name)
      else node.content?.forEach(collect)
    }
    collect(content)
    const saved = { ...note, revision, files, lifecycle: undefined }
    this.set({
      catalog: catalog ?? current,
      notes: [saved, ...this.state.notes.filter((n) => n.id !== note.id)],
    })
    return saved
  }
  edit = (
    changes: Partial<
      Pick<Note, 'title' | 'favorite' | 'tags' | 'notebook' | 'folder' | 'journal' | 'calendarDate'>
    >,
    doc?: Node,
  ) => {
    const current = this.state.draft
    if (!current || (this.state.busy && !this.imports) || current.note.status !== 'active') return
    const draft = {
      note: { ...current.note, ...changes, modified: Math.max(current.note.created, Date.now()) },
      doc: doc ?? current.doc,
    }
    // Publish the first edit together with its dirty status. TipTap already
    // renders subsequent body transactions without repainting the whole shell.
    const before = this.state.status
    this.state = { ...this.state, draft }
    this.saver.change(draft)
    if (!doc && this.state.status === before) this.set({ draft })
  }
  editBody = (id: string, doc: Node) => {
    if (this.state.draft?.note.id === id) this.edit({}, doc)
  }
  flush = async (failures = this.importFailures) => {
    while (this.imports) await this.imports
    const saved = await this.saver.flush()
    return saved && failures === this.importFailures
  }
  private requireClean() {
    if (this.state.status !== 'saved' || this.imports) throw Error()
  }
  saveCopy = () => {
    if (this.state.status !== 'failed' || this.state.busy) return
    this.recover = true
    void this.run(() => undefined).finally(() => {
      this.recover = false
    })
  }
  dismiss = () => this.set({ error: undefined })
  report = (error: string) => this.set({ error })
  // Serialize switches, lifecycle actions and close behind the latest save.
  run = (task: () => Promise<void> | void, onFailure?: () => void) => {
    const failures = this.importFailures
    this.set({ busy: true, error: undefined })
    const next = this.queue.then(async () => {
      try {
        if (await this.flush(failures)) await task()
        else onFailure?.()
      } catch {
        this.report(
          this.repo
            ? 'Could not complete that action. Check storage and try again. If the document changed elsewhere, save any pending edits before reopening.'
            : 'Open the Windows app to save writing.',
        )
        onFailure?.()
      } finally {
        if (this.queue === next) this.set({ busy: false })
      }
    })
    this.queue = next
    return next
  }
  open = async (id: string) => {
    this.requireClean()
    const note = this.state.notes.find((n) => n.id === id)
    if (note?.status !== 'active' || !this.repo) throw Error()
    if (this.state.draft?.note.id === id) return
    const { validate } = await editorModel()
    const doc = validate(await this.repo.read(note))
    this.set({ draft: { note, doc }, status: 'saved' })
  }
  clear = () => {
    this.requireClean()
    this.set({ draft: undefined })
  }
  create = async (
    copy = false,
    notebook = '',
    folder = '',
    journal?: JournalMetadata,
    calendarDate?: string,
  ) => {
    this.requireClean()
    const { blank, validate, serialize } = await editorModel()
    const source = copy ? this.state.draft : undefined
    const doc = source?.doc ?? validate(blank)
    const { content, text } = serialize(doc)
    const now = Date.now()
    const note = await this.commit(
      {
        id: crypto.randomUUID(),
        revision: 0,
        journal: source?.note.journal ?? journal,
        calendarDate,
        title: source
          ? ((source.note.title || 'Untitled') + ' (copy)').slice(0, 400)
          : !journal && settings.snapshot().title === 'Current date'
            ? label(localDate())
            : '',
        text,
        created: now,
        modified: now,
        status: 'active',
        favorite: false,
        tags: source?.note.tags ?? [],
        notebook: source?.note.notebook ?? notebook,
        folder: source?.note.folder ?? folder,
      },
      content,
    )
    this.set({ draft: { note, doc }, status: 'saved' })
  }
  move = async (status: 'archived' | 'trash', id = this.state.draft?.note.id) => {
    const current = this.state.draft
    if (!current || current.note.id !== id) throw Error()
    await this.transition([current.note], status === 'archived' ? 'archive' : 'trash')
  }
  retain = async (
    days: Retention,
    confirmed: boolean,
    typed = false,
    preview = candidates(this.state.notes, days, Date.now()),
  ) => {
    this.requireClean()
    const { catalog, notes, retention: expected } = this.state
    const ids = new Set(preview.map((n) => n.id))
    if (native) {
      const updated = await retention(days, expected, confirmed, typed, catalog.version, preview)
      this.set({
        retention: days,
        catalog: updated ?? catalog,
        notes: updated ? notes.filter((n) => !ids.has(n.id)) : notes,
      })
    } else {
      if (preview.length) await this.transition(preview, 'purge')
      this.set({ retention: days })
    }
  }
  transition = async (selected: Note[], action: Action) => {
    if (!this.repo) throw Error()
    this.requireClean()
    const { catalog, notes, draft } = this.state
    const byId = new Map(notes.map((n) => [n.id, n]))
    if (selected.some((n) => byId.get(n.id)?.revision !== n.revision)) throw Error()
    const [patches, updated] = await this.repo.transition(catalog, selected, action)
    const ids = new Set(selected.map((n) => n.id))
    const changes = new Map(patches.map((p) => [p.id, p]))
    this.set({
      notes:
        action === 'purge'
          ? notes.filter((n) => !ids.has(n.id))
          : notes.map((n) => (changes.has(n.id) ? { ...n, ...changes.get(n.id) } : n)),
      catalog: updated ?? catalog,
      draft: draft && ids.has(draft.note.id) ? undefined : draft,
    })
  }
}
