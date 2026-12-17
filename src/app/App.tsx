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

import { localDate } from '../components/ui/dates'
import { another, dailyPrompt } from '../features/journal/model'
import { prompts } from '../features/home/model'
import { saveDailyPrompt, saveWeekStart } from '../repositories/workspace'
import { Tones } from '../features/tags/TagMark'
import { appearance } from '../features/appearance/engine'
import { Appearance } from '../features/appearance/Appearance'
const Archive = lazy(() => import('../features/archive/Archive'))
const Tags = lazy(() => import('../features/tags/TagWorkspace'))
const Calendar = lazy(() => import('../features/calendar/Calendar'))
const Journal = lazy(() => import('../features/journal/Journal'))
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

export function App({ data: initial, store }: { data: Workspace; store?: Session }) {
  const [session] = useState(() => store ?? new Session(initial))
  const state = useSyncExternalStore(session.subscribe, session.snapshot)
  const requested = useRoute()
  const [route, setRoute] = useState(requested)
  const [tagRequest, requestTag] = useState<{ id: string; key: string }>()
  const tones = useMemo(() => {
    const colors = new Map(state.catalog.tags.map((t) => [t.name, t.color]))
    for (const t of state.catalog.tags) if (!t.deleted) colors.set(t.name, t.color)
    return colors
  }, [state.catalog])
  const [message, setMessage] = useState<Message>()
  const [historyRequested, setHistoryRequested] = useState(false)
  const [picker, setPicker] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => appearance.subscribeClock(setNow), [])
  const [preferences, setPreferences] = useState<[number, string, number]>(
    initial.preferences ?? [1, '', 0],
  )
  const [weekStart, day, index] = preferences
  const today = localDate(now)
  const [calendarDay, setCalendarDay] = useState<string>()
  const selected = calendarDay ?? today
  const prompt = dailyPrompt(now, day === today ? index : undefined)
  const refresh = () =>
    session.run(async () => {
      const next = prompts.indexOf(another(prompt))
      await saveDailyPrompt(today, next)
      setPreferences(([start]) => [start, today, next])
    })
  const changeStart = (start: number) =>
    session.run(async () => {
      await saveWeekStart(start)
      setPreferences(([, key, i]) => [start, key, i])
    })
  const [focus, setFocus] = useState(false)
  const writing = route === 'Notes'
  const focused = focus && writing && !!state.draft
  const data = useMemo(
    () => ({
      name: initial.name,
      sample: initial.sample,
      catalog: state.catalog,
      items: [...state.notes.filter((n) => n.status === 'active').map(asItem)],
    }),
    [initial, state.notes, state.catalog],
  )
  useEffect(() => {
    if (route === requested) return
    void session.run(
      () => {
        if (location.hash !== href(requested) && requested !== 'Home') return
        const current = session.snapshot().draft?.note
        if (current?.status !== 'active' || requested !== (current.journal ? 'Journal' : 'Notes'))
          session.clear()
        setNow(new Date())
        if (requested !== 'Journal') setHistoryRequested(false)
        if (requested !== 'Tags') requestTag(undefined)
        setRoute(requested)
        setFocus(false)
      },
      () => {
        location.hash = href(route)
      },
    )
  }, [session, requested, route])
  function create(book = '', folder = '', copy = false, calendarDate?: string) {
    void session.run(async () => {
      await session.create(copy, book, book ? folder : '', undefined, calendarDate)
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
        async () => {
          await appearance.flush()
          await invoke<void>('finish_close')
        },
        () => {
          setFocus(false)
        },
      )
    window.addEventListener('cotidie-close', close)
    void invoke('editor_ready').catch(() => session.report('Close protection unavailable.'))
    return () => window.removeEventListener('cotidie-close', close)
  }, [session])
  function open(item: Item, favorite = false) {
    void session
      .run(async () => {
        await session.open(item.id)
        location.hash = href(item.kind)
      })
      .then(() => {
        if (favorite && session.snapshot().draft?.note.id === item.id)
          session.edit({ favorite: true })
      })
  }
  function start(kind: Item['kind'], context = prompt, date = localDate()) {
    if (kind === 'Notes') create()
    else
      void session.run(async () => {
        await session.create(false, '', '', {
          date,
          prompt: date === today ? context : undefined,
          dismissed: false,
        })
        location.hash = href('Journal')
      })
  }
  return (
    <Tones.Provider value={tones}>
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
            chooseTag={(id) => {
              requestTag({ id, key: crypto.randomUUID() })
              location.hash = href('Tags')
            }}
            data={data}
            open={open}
            notify={() => setMessage({ title: 'Notifications', detail: 'No notifications.' })}
          />
          <main
            key={route}
            className={
              route === 'Tags' || route === 'Archive'
                ? 'tags-main'
                : route === 'Calendar'
                  ? 'calendar-main'
                  : writing || route === 'Journal'
                    ? 'writing-main'
                    : ''
            }
          >
            {route === 'Home' ? (
              <Home
                activityRecords={state.notes}
                viewHistory={() => setHistoryRequested(true)}
                data={data}
                open={open}
                start={start}
                now={now}
                weekStart={weekStart}
                prompt={prompt}
                refresh={refresh}
              />
            ) : route === 'Tags' ? (
              <Suspense fallback={<p role="status">Opening tags…</p>}>
                <Tags
                  key={tagRequest?.key}
                  initial={tagRequest?.id}
                  session={session}
                  open={open}
                  now={now}
                />
              </Suspense>
            ) : route === 'Calendar' ? (
              <Suspense fallback={<p role="status">Opening calendar…</p>}>
                <Calendar
                  items={data.items}
                  weekStart={weekStart}
                  today={today}
                  selected={selected}
                  select={setCalendarDay}
                  open={open}
                  busy={state.busy}
                  createEntry={() => start('Journal', prompt, selected)}
                  createNote={() =>
                    create('', '', false, selected === today ? undefined : selected)
                  }
                />
              </Suspense>
            ) : route === 'Journal' ? (
              <Suspense fallback={<p role="status">Opening journal…</p>}>
                <Journal
                  showAll={historyRequested}
                  notes={state.notes}
                  session={session}
                  today={today}
                  prompt={prompt}
                  weekStart={weekStart}
                  changeStart={changeStart}
                />
              </Suspense>
            ) : route === 'Archive' ? (
              <Suspense fallback={<p role="status">Opening archive…</p>}>
                <Archive session={session} />
              </Suspense>
            ) : writing ? (
              <Suspense fallback={<p role="status">Opening notes…</p>}>
                <Notes
                  session={session}
                  focus={focused}
                  toggle={() => setFocus(!focused)}
                  create={create}
                />
              </Suspense>
            ) : (
              <Appearance />
            )}
          </main>
        </div>
        {picker && (
          <FavoritePicker
            items={data.items.filter((i) => !i.favorite)}
            close={() => setPicker(false)}
            pick={(item) => {
              setPicker(false)
              open(item, true)
            }}
          />
        )}
        {message && <Notice message={message} close={() => setMessage(undefined)} />}
        {state.error && (
          <Notice
            message={{ title: 'Action unavailable', detail: state.error }}
            close={session.dismiss}
          />
        )}
      </div>
    </Tones.Provider>
  )
}

function FavoritePicker({
  items,
  close,
  pick,
}: {
  items: Item[]
  close: () => void
  pick: (item: Item) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-label="Add Favorite" onClose={close}>
      <h2>Add Favorite</h2>
      {items.length === 0 && <p>No more items to add.</p>}
      {items.map((i) => (
        <Button className="w-full my-1" key={i.id} onClick={() => pick(i)}>
          <span className="truncate">{i.title}</span>
        </Button>
      ))}
      <Button onClick={close}>Cancel</Button>
    </dialog>
  )
}
