import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Item, Workspace } from '../types/workspace'
import { Sidebar } from '../components/layout/Sidebar'
import { useSidebar } from '../components/layout/useSidebar'
import { Toolbar } from '../components/layout/Toolbar'
import { Button } from '../components/ui'
import { Home } from '../features/home/Home'

import { Full, Quick, initialContext } from '../features/search/Search'
import { Service } from '../features/search/service'
import type { Source } from '../features/search/index'
import { checkTarget } from '../repositories/search'
import { record, trackOpened } from '../features/search/history'
import { Session } from '../features/notes/session'
import { asItem } from '../repositories/notes'
import { useRoute, href, currentRoute, useRecoveryTab } from './routes'
import { Boundary } from './Boundary'

import { localDate } from '../components/ui/dates'
import { another, dailyPrompt } from '../features/journal/model'
import { prompts } from '../features/home/model'
import { saveDailyPrompt } from '../repositories/workspace'
import { Tones } from '../features/tags/TagMark'
import { appearance } from '../features/appearance/engine'
import { Landscape } from '../features/appearance/Landscape'
import { Settings } from '../features/settings/Settings'
import { usePrefs, settings } from '../features/settings/store'
import { firstDay, type Group } from '../features/settings/model'
import { useBackground, remember } from '../features/settings/background'
import { match } from '../features/settings/shortcuts'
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
  const [service] = useState(() => new Service())
  useEffect(() => service.start(session), [service, session])
  useEffect(() => trackOpened(session), [session])
  const [quick, show] = useState(false)
  const [favoriteSearch, setFavoriteSearch] = useState(false)
  const [memory] = useState(() => {
    let value = initialContext
    return {
      get: () => value,
      set: (next: typeof value) => {
        value = next
        setFavoriteSearch(next.filters.favorite)
      },
    }
  })
  const [canReturn, allowReturn] = useState(false)
  const [searchKey, restart] = useState(0)
  const [archived, preview] = useState<{ id: string; key: string }>()
  const requested = useRoute()
  const recoveryTab = useRecoveryTab()
  const [notebooks, requestNotebooks] = useState(false)
  const [route, setRoute] = useState(requested)
  const [tagRequest, requestTag] = useState<{ id: string; key: string }>()
  const tones = useMemo(() => {
    const colors = new Map(state.catalog.tags.map((t) => [t.name, t.color]))
    for (const t of state.catalog.tags) if (!t.deleted) colors.set(t.name, t.color)
    return colors
  }, [state.catalog])
  const [reminded, setReminded] = useState('')
  useEffect(() => {
    const shown = () => setReminded(localDate())
    window.addEventListener('cotidie-reminder-shown', shown)
    return () => window.removeEventListener('cotidie-reminder-shown', shown)
  }, [])
  const [message, setMessage] = useState<Message>()
  const [historyRequested, setHistoryRequested] = useState(false)
  const [picker, setPicker] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => appearance.subscribeClock(setNow), [])
  const [preferences, setPreferences] = useState<[number, string, number]>(
    initial.preferences ?? [1, '', 0],
  )
  const [stored, day, index] = preferences
  const p = usePrefs()
  useEffect(() => {
    let last = settings.snapshot()
    return settings.subscribe(() => {
      const next = settings.snapshot()
      if (
        (!next.rememberSearch && last.rememberSearch) ||
        next.searches.length < last.searches.length
      ) {
        memory.set(initialContext)
        allowReturn(false)
      }
      last = next
    })
  }, [memory])
  const weekStart = firstDay(p.systemWeek, stored)
  useBackground(session, p, now)
  const today = localDate(now)
  const zone = useMemo(
    () => now.getTimezoneOffset() + '/' + Intl.DateTimeFormat().resolvedOptions().timeZone,
    [now],
  )
  const [calendarDay, setCalendarDay] = useState<string | undefined>(() =>
    p.calendar === 'Last viewed month' && p.month ? p.month + '-01' : undefined,
  )
  const [category, choose] = useState<Group>('General')
  const { id: activeId, status: activeStatus, journal: activeJournal } = state.draft?.note ?? {}
  useEffect(() => {
    const patch: Partial<typeof p> = route === 'Search' ? {} : { last: route }
    if (activeStatus === 'active' && p.remember)
      patch[activeJournal ? 'journalId' : 'noteId'] = activeId
    if (route === 'Calendar' && p.calendar === 'Last viewed month')
      patch.month = (calendarDay ?? today).slice(0, 7)
    remember(patch, session)
  }, [
    route,
    activeId,
    activeStatus,
    activeJournal,
    p.remember,
    p.calendar,
    calendarDay,
    today,
    session,
  ])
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
      await settings.update({ systemWeek: false }, start)
      setPreferences(([, key, i]) => [start, key, i])
    })
  const [focus, setFocus] = useState(false)
  const writing = route === 'Notes'
  const focused = focus && writing && !!state.draft
  const sidebar = useSidebar(
    !!(
      state.busy ||
      state.importing ||
      state.error ||
      quick ||
      message ||
      picker ||
      (focused && !p.focusSidebar)
    ),
    (message) => session.report(message),
  )
  const data = useMemo(
    () => ({
      name: p.name || initial.name,
      sample: initial.sample,
      catalog: state.catalog,
      items: [...state.notes.filter((n) => n.status === 'active').map(asItem)],
    }),
    // Re-project local Calendar placements after timezone changes. Untitled
    // journal entries use the current date format inside asItem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initial, p.name, p.date, state.notes, state.catalog, zone],
  )
  useEffect(() => {
    if (route === requested) return
    void session.run(
      () => {
        if (currentRoute() !== requested) return
        const current = session.snapshot().draft?.note
        if (current?.status !== 'active' || requested !== (current.journal ? 'Journal' : 'Notes'))
          session.clear()
        setNow(new Date())
        if (requested !== 'Journal') setHistoryRequested(false)
        if (requested !== 'Notes') requestNotebooks(false)
        if (requested !== 'Archive') preview(undefined)
        if (requested !== 'Tags') requestTag(undefined)
        setRoute(requested)
        setFocus(false)
      },
      () => {
        requestNotebooks(false)
        location.hash = href(route)
      },
    )
  }, [session, requested, route])
  function create(book = '', folder = '', copy = false, calendarDate?: string) {
    if (session.snapshot().busy) return
    void session.run(async () => {
      await session.create(copy, book, book ? folder : '', undefined, calendarDate)
      location.hash = href('Notes')
    })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.key === 'F5' || (e.ctrlKey && e.key.toLowerCase() === 'r')) &&
        (state.busy || state.importing || state.status !== 'saved')
      )
        e.preventDefault()
      if (document.querySelector('dialog[open]')) return
      if (e.isComposing) return
      if (e.key === 'Escape' && !e.defaultPrevented) setFocus(false)
      const action = match(e, p.keys)
      if (
        !action ||
        (action === 'focus' && (!writing || !state.draft)) ||
        ((action === 'save' || action === 'find') && !state.draft)
      )
        return
      e.preventDefault()
      if (e.repeat) return
      switch (action) {
        case 'note':
          create()
          break
        case 'journal':
          start('Journal')
          break
        case 'settings':
          location.hash = href('Settings')
          break
        case 'save':
          void session.flush()
          break
        case 'focus':
          setFocus(!focused)
          break
        case 'sidebar':
          sidebar.toggle()
          break
        case 'search':
          show(true)
          break
        case 'find':
          window.dispatchEvent(new Event('cotidie-find'))
          break
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (!isTauri()) return
    let closing = false
    const close = () => {
      if (closing) return
      closing = true
      void session
        .run(
          async () => {
            await Promise.all([appearance.flush(), settings.flush()])
            await invoke<void>('finish_close')
          },
          () => {
            setFocus(false)
            show(false)
            void invoke('cancel_close').catch(() =>
              session.report('Close cancelled. Check your pending edits before retrying.'),
            )
          },
        )
        .finally(() => {
          closing = false
        })
    }
    const hidden = () => {
      if (document.hidden && session.snapshot().status === 'unsaved') void session.flush()
    }
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('cotidie-close', close)
    void invoke('editor_ready').catch(() => session.report('Close protection unavailable.'))
    return () => {
      window.removeEventListener('cotidie-close', close)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [session])
  function result(target: Source, query: string) {
    show(false)
    void session.run(async () => {
      const { notes, catalog } = session.snapshot()
      if ('documents' in target) {
        if (!catalog.tags.some((t) => t.id === target.id && !t.deleted)) throw Error()
        await checkTarget(catalog.version).catch((error) => {
          service.rejected(target, catalog.version, error)
          throw Error()
        })
        requestTag({ id: target.id, key: crypto.randomUUID() })
        location.hash = href('Tags')
      } else {
        const n = notes.find((n) => n.id === target.id)
        if (!n || n.status === 'trash' || n.status !== target.status) throw Error()
        await checkTarget(catalog.version, n).catch((error) => {
          service.rejected(n, catalog.version, error)
          throw Error()
        })
        if (n.status === 'archived') {
          preview({ id: n.id, key: crypto.randomUUID() })
          location.hash = href('Archive')
        } else {
          await session.open(n.id).catch((error) => {
            service.rejected(n, catalog.version, error)
            throw Error()
          })
          location.hash = href(n.journal ? 'Journal' : 'Notes')
        }
      }
      if (route === 'Search') allowReturn(true)
      record(session, query)
    })
  }
  const searchProps = { session, service, today, zone, open: result }
  function fullSearch(query: string, favorite = false) {
    memory.set({ ...initialContext, query, filters: { ...initialContext.filters, favorite } })
    restart((k) => k + 1)
    location.hash = href('Search')
  }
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
    if (session.snapshot().busy) return
    if (kind === 'Notes') create()
    else
      void session.run(async () => {
        await session.create(false, '', '', {
          date,
          prompt: p.prompts && date === today ? context : undefined,
          dismissed: false,
        })
        location.hash = href('Journal')
      })
  }
  return (
    <Tones.Provider value={tones}>
      <div
        data-sidebar={sidebar.collapsed ? 'collapsed' : 'expanded'}
        data-narrow={sidebar.narrow || undefined}
        className={
          'shell' + (focused ? ' focused' : '') + (focused && p.focusSidebar ? ' with-sidebar' : '')
        }
      >
        <Landscape route={route} />
        <Sidebar
          layout={sidebar}
          active={route}
          trash={recoveryTab === 'Trash'}
          search={() => show(true)}
          favoriteSearch={favoriteSearch}
          browseFavorites={() => fullSearch('', true)}
          notebooks={() => {
            setFocus(false)
            requestNotebooks(true)
            location.hash = href('Notes')
          }}
          appearance={() => {
            choose('Appearance')
            location.hash = href('Settings')
          }}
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
            notify={() =>
              setMessage({
                title: 'Notifications',
                detail:
                  reminded === today
                    ? 'Today’s journaling reminder was shown.'
                    : 'No notifications.',
              })
            }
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
            <Boundary>
              {route === 'Search' ? (
                <Full key={searchKey} {...searchProps} memoryRef={memory} />
              ) : route === 'Home' ? (
                <Home
                  personalize={() => {
                    choose('Home & Dashboard')
                    location.hash = href('Settings')
                  }}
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
                  <Archive
                    session={session}
                    key={archived?.key}
                    initial={archived?.id}
                    tab={recoveryTab}
                  />
                </Suspense>
              ) : writing ? (
                <Suspense fallback={<p role="status">Opening notes…</p>}>
                  <Notes
                    session={session}
                    notebookRequest={notebooks ? () => requestNotebooks(false) : undefined}
                    focus={focused}
                    toggle={() => setFocus(!focused)}
                    create={create}
                  />
                </Suspense>
              ) : (
                <Settings
                  session={session}
                  category={category}
                  choose={choose}
                  start={stored}
                  weekChanged={(start) => setPreferences(([, key, i]) => [start, key, i])}
                />
              )}
            </Boundary>
          </main>
        </div>
        {quick && (
          <Quick
            {...searchProps}
            back={
              canReturn && route !== 'Search'
                ? () => {
                    show(false)
                    location.hash = href('Search')
                  }
                : undefined
            }
            close={() => show(false)}
            all={(query) => {
              show(false)
              record(session, query)
              fullSearch(query)
            }}
          />
        )}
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
