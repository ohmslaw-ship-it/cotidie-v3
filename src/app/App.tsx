import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Item, Workspace } from '../types/workspace'
import { Sidebar } from '../components/layout/Sidebar'
import { Toolbar } from '../components/layout/Toolbar'
import { Button } from '../components/ui'
import { Home } from '../features/home/Home'

import { Session } from '../features/notes/session'
import { asItem } from '../repositories/notes'
import { useRoute, href } from './routes'

const Notes = lazy(async () => ({ default: (await import('../features/notes/Notes')).Notes }))

type Message = { title: string; detail: string }
function Notice({ message, close }: { message: Message; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="notice" onClose={close}>
      <h2 id="notice">{message.title}</h2>
      <p>{message.detail}</p>
      <Button onClick={() => ref.current?.close()}>Close</Button>
    </dialog>
  )
}

export function App({ data: initial }: { data: Workspace }) {
  const [session] = useState(() => new Session(initial))
  const state = useSyncExternalStore(session.subscribe, session.snapshot)
  const requested = useRoute()
  const [route, setRoute] = useState(requested)
  const [message, setMessage] = useState<Message>()
  const [picker, setPicker] = useState(false)
  const [prompt, setPrompt] = useState<string>()
  const [focus, setFocus] = useState(false)
  const writing = route === 'Notes' || route === 'Archive'
  const focused = focus && writing && !!state.draft
  const data = useMemo(
    () => ({
      ...initial,
      items: [
        ...initial.items.filter((i) => i.kind === 'Journal'),
        ...state.notes.filter((n) => n.status === 'active').map(asItem),
      ],
    }),
    [initial, state.notes],
  )
  useEffect(() => {
    if (route === requested) return
    void session.run(
      () => {
        if (location.hash !== href(requested) && requested !== 'Home') return
        if (requested !== 'Notes' || session.snapshot().draft?.note.status !== 'active')
          session.clear()
        if (requested !== 'Journal') setPrompt(undefined)
        setRoute(requested)
        setFocus(false)
      },
      () => {
        location.hash = href(route)
      },
    )
  }, [session, requested, route])
  function create(book = '', folder = '', copy = false) {
    void session.run(async () => {
      await session.create(copy, book, book ? folder : '')
      location.hash = href('Notes')
    })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.key === 'F5' || (e.ctrlKey && e.key.toLowerCase() === 'r')) &&
        (state.busy || state.status !== 'saved')
      )
        e.preventDefault()
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') setFocus(false)
      if (!e.ctrlKey || e.altKey || e.shiftKey) return
      switch (e.key.toLowerCase()) {
        case 'n':
          e.preventDefault()
          if (!e.repeat) create()
          break
        case 's':
          e.preventDefault()
          void session.flush()
          break
        case 'k':
          if (focused) {
            e.preventDefault()
            setFocus(false)
            requestAnimationFrame(() =>
              document.querySelector<HTMLInputElement>('.search input')?.focus(),
            )
          }
          break
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (!isTauri()) return
    const close = () =>
      session.run(
        () => invoke<void>('finish_close'),
        () => {
          setFocus(false)
        },
      )
    window.addEventListener('cotidie-close', close)
    void invoke('editor_ready').catch(() => session.report('Close protection unavailable.'))
    return () => window.removeEventListener('cotidie-close', close)
  }, [session])
  function open(item: Item) {
    if (item.kind === 'Notes')
      void session.run(async () => {
        await session.open(item.id)
        location.hash = href('Notes')
      })
    else setMessage({ title: item.title, detail: item.preview })
  }
  function start(kind: Item['kind'], prompt?: string) {
    if (kind === 'Notes') create()
    else {
      setPrompt(prompt)
      location.hash = href(kind)
    }
  }
  return (
    <div className={'shell' + (focused ? ' focused' : '')}>
      <Sidebar
        active={route}
        favorites={data.items.filter((i) => i.favorite)}
        open={open}
        add={() => {
          if (state.draft?.note.status === 'active' && !state.draft.note.favorite)
            session.edit({ favorite: true })
          else setPicker(true)
        }}
      />
      <div className="workspace">
        <Toolbar
          data={data}
          open={open}
          notify={() => setMessage({ title: 'Notifications', detail: 'No notifications.' })}
        />
        <main key={route} className={writing ? 'writing-main' : ''}>
          {route === 'Home' ? (
            <Home data={data} open={open} start={start} />
          ) : writing ? (
            <Suspense fallback={<p role="status">Opening notes…</p>}>
              <Notes
                session={session}
                archive={route === 'Archive'}
                focus={focused}
                toggle={() => setFocus(!focused)}
                create={create}
              />
            </Suspense>
          ) : (
            <section className="development">
              <small>In development</small>
              <h1>{route}</h1>
              {prompt && <blockquote>{prompt}</blockquote>}
              <p>
                {route === 'Journal'
                  ? 'The editor is not available yet. Nothing has been created.'
                  : route + ' is planned for a later phase.'}
              </p>
              <a href={href('Home')}>Back to Home</a>
            </section>
          )}
        </main>
      </div>
      {picker && (
        <FavoritePicker
          items={data.items.filter((i) => i.kind === 'Notes' && !i.favorite)}
          close={() => setPicker(false)}
          pick={(id) => {
            setPicker(false)
            void session
              .run(async () => {
                await session.open(id)
                location.hash = href('Notes')
              })
              .then(() => {
                if (session.snapshot().draft?.note.id === id) session.edit({ favorite: true })
              })
          }}
        />
      )}
      {message && <Notice message={message} close={() => setMessage(undefined)} />}
      {state.error && (
        <Notice
          message={{ title: 'Notes unavailable', detail: state.error }}
          close={session.dismiss}
        />
      )}
    </div>
  )
}

function FavoritePicker({
  items,
  close,
  pick,
}: {
  items: Item[]
  close: () => void
  pick: (id: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-label="Add Favorite" onClose={close}>
      <h2>Add Favorite</h2>
      {items.length === 0 && <p>No more notes to add.</p>}
      {items.map((i) => (
        <Button className="w-full my-1" key={i.id} onClick={() => pick(i.id)}>
          <span className="truncate">{i.title}</span>
        </Button>
      ))}
      <Button onClick={close}>Cancel</Button>
    </dialog>
  )
}
