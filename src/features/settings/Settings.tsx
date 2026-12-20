import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  CalendarDays,
  Database,
  House,
  Info,
  Keyboard as Keys,
  Palette,
  PenLine,
  SlidersHorizontal,
} from 'lucide-react'
import { Button } from '../../components/ui'
import { Appearance } from '../appearance/Appearance'
import { appearance } from '../appearance/engine'
import { defaults as atmosphere } from '../appearance/model'
import type { Session } from '../notes/session'
import { settings, usePrefs } from './store'
import { groups, resetValues, type Group, type Key } from './model'
import { native, registration } from '../../repositories/settings'
import { Confirm, Field, Name, Row, Switch, type Run } from './Controls'
import { Keyboard } from './Keyboard'
import { Recovery } from './Recovery'
import { version } from '../../../src-tauri/tauri.conf.json'

const icons = {
  General: SlidersHorizontal,
  Appearance: Palette,
  'Editor & Writing': PenLine,
  'Journal & Calendar': CalendarDays,
  'Home & Dashboard': House,
  Notifications: Bell,
  'Keyboard Shortcuts': Keys,
  'Data & Recovery': Database,
  About: Info,
}
const sections = Object.keys(groups) as Group[]
export async function resetSteps(steps: [string, () => Promise<void>][]) {
  const completed: string[] = []
  for (const [label, change] of steps) {
    try {
      await change()
      completed.push(label)
    } catch {
      const progress = completed.length
        ? ' Completed steps include ' + completed.join(', ') + '.'
        : ''
      return (
        'Reset stopped at ' +
        label +
        '.' +
        progress +
        ' Check storage and permissions, then repeat Reset to finish. Your writing is unaffected.'
      )
    }
  }
}
type Props = {
  session: Session
  category: Group
  choose: (name: Group) => void
  start: number
  weekChanged: (value: number) => void
}
export function Settings({ session, category, choose, start, weekChanged }: Props) {
  const p = usePrefs()
  const [startup, setStartup] = useState<boolean | null>()
  const [confirm, setConfirm] = useState<'all' | 'category' | 'register'>()
  const [generation, refresh] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (native) void registration().then(setStartup, () => setStartup(null))
  }, [])
  const run: Run = (task) => {
    void session.run(async () => {
      try {
        await task()
      } catch {
        session.report(
          'Could not complete this change. Check permissions, storage and the system clock, then reopen Settings to verify the saved values.',
        )
      }
    })
  }
  function reset(all: boolean) {
    run(async () => {
      const group = all ? undefined : category
      const steps: Parameters<typeof resetSteps>[0] = []
      if (all || group === 'Data & Recovery')
        steps.push(['disable automatic cleanup', () => session.retain(0, true)])
      if (native && (all || group === 'General')) {
        steps.push([
          'remove Windows startup registration',
          async () => {
            try {
              setStartup(await registration(false))
            } catch {
              setStartup(null)
              throw Error()
            }
          },
        ])
      }
      const week = all || group === 'Journal & Calendar' ? 1 : undefined
      steps.push([
        'restore protected preferences',
        async () => {
          await settings.update(resetValues(group), week)
          if (week !== undefined) weekChanged(week)
        },
      ])
      if (all || group === 'Appearance') {
        steps.push([
          'restore appearance',
          async () => {
            appearance.change(atmosphere)
            await appearance.flush()
            if (appearance.snapshot().error) throw Error()
          },
        ])
      }
      const issue = await resetSteps(steps)
      if (issue) session.report(issue)
      refresh((x) => x + 1)
      requestAnimationFrame(() => panel.current?.focus())
    })
  }
  function field(id: Key, title: string, detail?: string, disabled = false) {
    return <Field key={id} id={id} title={title} detail={detail} disabled={disabled} run={run} />
  }
  function content() {
    switch (category) {
      case 'General':
        return (
          <>
            <section className="card options">
              <Name key={p.name} run={run} />
              {field('startup', 'Startup workspace')}
              {field(
                'remember',
                'Remember last opened document',
                'Turning this off also clears the five recent documents.',
              )}
            </section>
            <section className="card options">
              {field(
                'rememberSearch',
                'Remember recent searches',
                'Turning this off clears up to ten saved searches.',
              )}
              <Button
                disabled={!p.searches.length}
                onClick={() => run(() => settings.update({ searches: [] }))}
              >
                Clear search history
              </Button>
              <Button
                disabled={!p.opened.length}
                onClick={() => run(() => settings.update({ opened: [] }))}
              >
                Clear recent documents
              </Button>
            </section>
            {native ? (
              <section className="card options">
                {typeof startup === 'boolean' ? (
                  <Row
                    title="Launch at Windows sign-in"
                    detail="Register this copy for your Windows account."
                  >
                    <Switch value={startup} change={() => setConfirm('register')} />
                  </Row>
                ) : (
                  <p>
                    {startup === null
                      ? 'Cannot verify registration. Check Windows startup settings.'
                      : 'Checking Windows startup…'}
                  </p>
                )}
                {field('geometry', 'Remember window size and position')}
                {settings.hasTray() ? (
                  <>
                    {field('minimize', 'Minimize to system tray')}
                    {field('close', 'Close to system tray', 'Use Quit in the tray menu to exit.')}
                  </>
                ) : (
                  <p>Tray unavailable. Closing exits the app.</p>
                )}
              </section>
            ) : (
              <p>
                Window position, tray behavior and launch at sign-in are available in the Windows
                app.
              </p>
            )}
            <section className="card options">
              {field('date', 'Date format')}
              {field('time', 'Time format')}
            </section>
            <p>Autosave and unsaved-change protection are always on in the Windows app.</p>
          </>
        )
      case 'Appearance':
        return (
          <>
            <Appearance />
            <section className="card options">
              {field('scale', 'Interface scale')}
              {field('density', 'Interface density')}
              {field('motion', 'Motion')}
            </section>
          </>
        )
      case 'Editor & Writing':
        return (
          <>
            <section className="card options">
              {field('font', 'Writing font')}
              {field('size', 'Font size')}
              {field('line', 'Line spacing')}
              {field('paragraph', 'Paragraph spacing')}
              {field('width', 'Writing width')}
            </section>
            <section className="card preview-sheet">
              <small>Live preview · Sample text</small>
              <div className="paper">
                <div className="tiptap">
                  <h2>A walk before breakfast</h2>
                  <p>
                    The path was <strong>still damp</strong> from the rain. At the bend, a heron
                    stood in the shallows, watching the water.
                  </p>
                  <p>
                    I left my watch at home. <em>Tomorrow I might do the same.</em>
                  </p>
                </div>
              </div>
            </section>
            <section className="card options">
              {field('spell', 'Spell checking', 'Uses available system dictionaries.')}
              {field(
                'markdown',
                'Markdown shortcuts',
                'Apply editor shortcuts as you type, such as # followed by a space for a heading.',
              )}
              {field(
                'toolbar',
                'Formatting toolbar',
                'Contextual tools appear on selection and can be pinned.',
              )}
              {field('title', 'Default note title', 'Only for new notes.')}
            </section>
            <h2>Writing statistics</h2>
            <section className="card options">
              {field('words', 'Word count')}
              {field('characters', 'Character count')}
              {field('reading', 'Estimated reading time', 'About 200 words per minute.')}
            </section>
            <h2>Notes focus mode</h2>
            <section className="card options">
              {field('focusSidebar', 'Show app sidebar')}
              {field('focusTools', 'Show formatting controls')}
              {field('focusStats', 'Show selected statistics')}
            </section>
          </>
        )
      case 'Journal & Calendar':
        return (
          <>
            <section className="card options">
              {field(
                'journal',
                'Default journal view',
                'Last opened entry requires remembering documents in General.',
              )}
              {field(
                'prompts',
                'Reflection prompts',
                'Hide or show prompts in Journal without changing existing entries.',
              )}
            </section>
            <section className="card options">
              <Row title="First day of week" detail="Also sets the start of Your Week on Home.">
                <select
                  value={p.systemWeek ? 'system' : start}
                  onChange={(e) => {
                    const systemWeek = e.target.value === 'system'
                    const value = systemWeek ? start : Number(e.target.value)
                    run(async () => {
                      await settings.update({ systemWeek }, value)
                      weekChanged(value)
                    })
                  }}
                >
                  <option value="system">System</option>
                  {[
                    'Sunday',
                    'Monday',
                    'Tuesday',
                    'Wednesday',
                    'Thursday',
                    'Friday',
                    'Saturday',
                  ].map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </Row>
              {field('calendar', 'Calendar on startup')}
              {field('weeks', 'Week numbers', 'Week 1 contains January 4.')}
              {field('noteMarks', 'Note activity indicators')}
              {field('journalMarks', 'Journal activity indicators')}
            </section>
          </>
        )
      case 'Home & Dashboard':
        return (
          <>
            <p>Choose what appears on Home. Hidden sections keep their data.</p>
            <section className="card options">
              {field('greeting', 'Signature greeting card')}
              {field('quick', 'Quick actions')}
              {field('recent', 'Recent notes')}
              {field('highlights', 'Journal highlights')}
              {field('reflection', 'Reflection prompts')}
              {field('activity', 'Weekly activity')}
            </section>
          </>
        )
      case 'Notifications':
        return (
          <>
            <p>
              Daily invitations are available while the Windows app is running, including in the
              tray. Quit stops reminders. Windows may silence or block alerts.
            </p>
            <section className="card options">
              {field(
                'desktop',
                'Desktop notifications',
                'Use Windows notification settings to manage delivery.',
              )}
              {field('sound', 'Notification sound', 'Subject to system settings.', !p.desktop)}
              {field(
                'reminder',
                'Daily journaling reminder',
                'No titles or writing appear in the invitation.',
                !p.desktop,
              )}
              {field('at', 'Reminder time', 'Local time', !p.desktop)}
            </section>
            {p.desktop && p.reminder && (
              <section className="card">
                <small>Reminder preview · {p.at}</small>
                <p>Take a moment to write in your journal.</p>
              </section>
            )}
            <p>
              {native
                ? 'After sleep or restart, reminders can arrive up to an hour late.'
                : 'Browser preview only. These choices never send desktop alerts.'}
            </p>
          </>
        )
      case 'Keyboard Shortcuts':
        return <Keyboard run={run} />
      case 'Data & Recovery':
        return <Recovery session={session} run={run} />
      case 'About':
        return (
          <section className="card">
            <h2>cotidie</h2>
            <p>
              Version {version} · {import.meta.env.DEV ? 'Development' : 'Release'} ·{' '}
              {native ? 'Windows desktop' : 'Browser preview'}
            </p>
            <p>
              A local-first workspace for notes, journaling and reflection. The desktop app uses
              Tauri and WebView2 on Windows.
            </p>
            <h2>Third-party software</h2>
            <p>
              React, TipTap core and Tailwind CSS · MIT
              <br />
              Tauri · MIT or Apache 2.0
              <br />
              Lucide · ISC and MIT
              <br />
              Inter · SIL Open Font License 1.1
              <br />
              SQLite · Public domain
            </p>
          </section>
        )
    }
  }
  return (
    <div className="settings">
      <aside>
        <h1>Settings</h1>
        <nav aria-label="Settings categories">
          {sections.map((section) => {
            const Icon = icons[section]
            return (
              <Button
                data-section={section}
                key={section}
                aria-current={category === section ? 'page' : undefined}
                onClick={() => {
                  choose(section)
                  requestAnimationFrame(() => {
                    panel.current?.focus()
                    panel.current?.closest('main')?.scrollTo?.(0, 0)
                  })
                }}
              >
                <Icon />
                {section}
              </Button>
            )
          })}
        </nav>
        <Button onClick={() => setConfirm('all')}>Reset all preferences</Button>
      </aside>
      <div
        className="setting-panel"
        key={category + generation}
        tabIndex={-1}
        ref={panel}
        aria-label={category}
        role="region"
      >
        {category !== 'Appearance' && <h1>{category}</h1>}
        {content()}
        {category !== 'About' && (
          <div>
            <Button onClick={() => setConfirm('category')}>
              {category === 'Home & Dashboard'
                ? 'Restore Default Dashboard'
                : category === 'Keyboard Shortcuts'
                  ? 'Restore all shortcuts'
                  : 'Reset ' + category}
            </Button>
          </div>
        )}
        {!native && category !== 'Appearance' && (
          <small>Browser preview · Changes last until reload.</small>
        )}
      </div>
      {confirm === 'register' ? (
        <Confirm
          title="Change Windows startup?"
          action="Apply"
          cancel={() => setConfirm(undefined)}
          accept={() => {
            setConfirm(undefined)
            run(async () => {
              try {
                setStartup(await registration(!startup))
              } catch {
                setStartup(null)
                throw Error()
              }
            })
          }}
        >
          {startup ? 'Remove this copy from' : 'Add this copy to'} your Windows sign-in
          applications.
        </Confirm>
      ) : (
        confirm && (
          <Confirm
            title={confirm === 'all' ? 'Reset all preferences?' : 'Reset ' + category + '?'}
            action="Reset"
            cancel={() => setConfirm(undefined)}
            accept={() => {
              setConfirm(undefined)
              reset(confirm === 'all')
            }}
          >
            Restore {confirm === 'all' ? 'all settings' : category} to defaults.{' '}
            {native && (confirm === 'all' || category === 'General')
              ? 'Windows startup registration and tray preferences will be turned off. '
              : ''}
            {confirm === 'all' || category === 'Data & Recovery'
              ? 'Automatic cleanup will stop. '
              : ''}
            {(confirm === 'all' || category === 'General') &&
              'Recent searches and recent documents will be cleared. '}
            Your writing, formatting and recoverable items will stay intact.
          </Confirm>
        )
      )}
    </div>
  )
}
