import { afterEach, it, expect, vi } from 'vitest'
import { cleanup, render, screen, act, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { defaults, normalize, registry, resetValues, groups } from './model'
import { settings, createStore } from './store'
import { allowed, match, shortcuts, validBindings } from './shortcuts'
import { reminderDue } from './background'
import { label, clock, weekNumber } from '../../components/ui/dates'
import { App } from '../../app/App'
import { Session } from '../notes/session'
import { resetSteps } from './Settings'
it('reports partial reset in order and permits reconciliation without rollback', async () => {
  const retention = vi.fn(async () => {})
  const registration = vi.fn(async () => {}).mockRejectedValueOnce(Error())
  const profile = vi.fn(async () => {})
  const steps: Parameters<typeof resetSteps>[0] = [
    ['cleanup', retention],
    ['registration', registration],
    ['preferences', profile],
  ]
  expect(await resetSteps(steps)).toContain(
    'Reset stopped at registration. Completed steps include cleanup.',
  )
  expect(profile).not.toHaveBeenCalled()
  expect(await resetSteps(steps)).toBeUndefined()
  expect(retention).toHaveBeenCalledTimes(2)
  expect(profile).toHaveBeenCalledOnce()
})
afterEach(async () => {
  cleanup()
  history.replaceState(null, '', '/')
  await settings.update(defaults)
  vi.restoreAllMocks()
})
it('covers every key once and recovers invalid fields independently', () => {
  expect(Object.values(groups).flat().sort()).toEqual(Object.keys(registry).sort())
  expect(normalize(null)).toEqual(defaults)
  expect(
    normalize({
      scale: 126,
      size: 11,
      density: 'big',
      sound: 'true',
      at: '24:01',
      name: 'Demo',
      month: '2026-13',
      keys: {},
      last: 'missing',
    }),
  ).toEqual({ ...defaults, name: 'Demo' })
})
it('serializes successful commits and keeps the last durable value on failure', async () => {
  const write = vi.fn(async (revision: number) => revision + 1)
  const s = createStore(write)
  await Promise.all([s.update({ name: 'One' }), s.update({ size: 24 })])
  expect(write.mock.calls.map((c) => c[0])).toEqual([0, 1])
  const fresh = createStore(write)
  await fresh.load(async () => ({ revision: 2, values: s.snapshot(), tray: true }))
  expect(fresh.snapshot()).toMatchObject({ name: 'One', size: 24 })
  write.mockRejectedValueOnce(Error())
  await expect(fresh.update({ name: 'Two' })).rejects.toThrow()
  expect(fresh.snapshot().name).toBe('One')
  await expect(fresh.update({ scale: 87 })).rejects.toThrow()
  await fresh.update({ size: defaults.size })
  expect(fresh.snapshot().size).toBe(16)
})
it('applies presentation tokens and isolates category and global resets', async () => {
  await settings.update({
    scale: 125,
    motion: 'Reduce motion',
    density: 'Compact',
    font: 'Serif',
    size: 28,
    width: 'Narrow',
    paragraph: 'Compact',
    line: 'Relaxed',
    quick: false,
    desktop: true,
  })
  const root = document.documentElement
  expect(root.dataset).toMatchObject({ motion: 'Reduce motion', density: 'Compact' })
  expect(
    [
      'ui-scale',
      'writing-font',
      'writing-size',
      'writing-width',
      'writing-space',
      'writing-line',
    ].map((k) => root.style.getPropertyValue('--' + k)),
  ).toEqual(['1.25', 'Georgia, serif', '28px', '620px', '.25em', '1.9'])
  await settings.update(resetValues('Editor & Writing'))
  expect(settings.snapshot()).toMatchObject({
    quick: false,
    desktop: true,
    size: 16,
    font: 'Automatic',
  })
  expect(root.style.getPropertyValue('--writing-font')).toBe('')
  await settings.update(resetValues())
  expect(settings.snapshot()).toEqual(defaults)
})
it('retains an existing writing font even when it matches the former default', async () => {
  const store = createStore()
  for (const [font, token] of [
    ['Sans-serif', 'var(--font-sans)'],
    ['Serif', 'Georgia, serif'],
    ['Monospace', 'Consolas, monospace'],
  ]) {
    await store.load(async () => ({ revision: 1, values: { font }, tray: false }))
    expect(document.documentElement.style.getPropertyValue('--writing-font')).toBe(token)
  }
  await store.load(async () => ({ revision: 0, values: null, tray: false }))
  expect(document.documentElement.style.getPropertyValue('--writing-font')).toBe('')
})
it('uses local civil labels, time format and four-day week boundaries', async () => {
  await settings.update({ date: 'DD/MM/YYYY', time: '24-hour' })
  expect(label('2027-01-03')).toBe('03/01/2027')
  expect(clock(+new Date(2026, 11, 8, 19, 15))).toBe('19:15')
  expect(weekNumber('2020-12-28')).toBe(53)
  expect(weekNumber('2021-01-03')).toBe(1)
  expect(weekNumber('2021-01-04')).toBe(1)
})
it('limits opt-in reminders to one local day and a bounded wake window', () => {
  const p = { ...defaults, reminder: true, desktop: true }
  const due = new Date(2027, 0, 15, 20, 0)
  expect(reminderDue(defaults, due, '')).toBe(false)
  expect(reminderDue({ ...p, desktop: false }, due, '')).toBe(false)
  expect(reminderDue(p, due, '')).toBe(true)
  expect(reminderDue(p, due, '2027-01-15')).toBe(false)
  expect(reminderDue(p, due, '2027-01-16')).toBe(false)
  expect(reminderDue(p, new Date(2027, 0, 15, 20, 59), '')).toBe(true)
  expect(reminderDue(p, new Date(2027, 0, 15, 21, 0), '')).toBe(false)
  expect(reminderDue(p, new Date(2027, 0, 15, 19, 59), '')).toBe(false)
})
it('upgrades the old sidebar binding without changing custom bindings or unrelated preferences', async () => {
  const store = createStore()
  for (const sidebar of ['Ctrl+B', 'Ctrl+F3', '']) {
    const keys = { ...shortcuts, sidebar, note: 'Ctrl+M' }
    await store.load(async () => ({ revision: 2, tray: false, values: { keys, scale: 115 } }))
    expect(store.snapshot()).toMatchObject({
      keys: { ...keys, sidebar: sidebar === 'Ctrl+B' ? 'Ctrl+\\' : sidebar },
      scale: 115,
      sidebarCollapsed: false,
    })
  }
  expect(normalize({ sidebarCollapsed: 'yes' }).sidebarCollapsed).toBe(false)
  await store.update({ sidebarCollapsed: true })
  const fresh = createStore()
  await fresh.load(async () => ({ revision: 3, tray: false, values: store.snapshot() }))
  expect(fresh.snapshot().sidebarCollapsed).toBe(true)
  await fresh.update(resetValues('Appearance'))
  expect(fresh.snapshot().sidebarCollapsed).toBe(false)
})
it('rejects shortcut collisions and reserves editing, IME and dialog input', () => {
  const key = (key: string) => new KeyboardEvent('keydown', { key, ctrlKey: true })
  expect(match(key('\\'), shortcuts)).toBe('sidebar')
  expect(allowed('Ctrl+B')).toBe(false)
  expect(allowed('Ctrl+Shift+B')).toBe(false)
  expect(match(key('m'), { ...shortcuts, note: 'Ctrl+M' })).toBe('note')
  expect(
    match(new KeyboardEvent('keydown', { key: 'n', ctrlKey: true, isComposing: true }), shortcuts),
  ).toBeUndefined()
  expect(validBindings({ ...shortcuts, note: shortcuts.save })).toBe(false)
  expect(validBindings({ ...shortcuts, note: '', search: '' })).toBe(true)
  expect(allowed('Ctrl+Z')).toBe(false)
  const e = key('b')
  const editor = document.createElement('div')
  editor.setAttribute('contenteditable', 'true')
  editor.dispatchEvent(e)
  expect(match(e, shortcuts)).toBeUndefined()
  const dialog = document.createElement('dialog')
  dialog.open = true
  document.body.append(dialog)
  expect(match(key('n'), shortcuts)).toBeUndefined()
  dialog.remove()
})
it('removes hidden dashboard panels and links the empty state back to settings', async () => {
  render(<App data={{ items: [] }} />)
  for (const name of groups['Home & Dashboard']) await act(() => settings.update({ [name]: false }))
  expect(document.querySelector('.home')).toBeNull()
  await userEvent.setup().click(screen.getByText('Personalize dashboard'))
  expect(await screen.findByText('Restore Default Dashboard')).toBeTruthy()
  await act(() => settings.update(resetValues('Home & Dashboard')))
  await userEvent.setup().click(screen.getByRole('link', { name: 'Home' }))
  await screen.findByText('New Note')
  expect(document.querySelectorAll('.highlights')).toHaveLength(2)
})
it('keeps preview isolated and applies writing settings to both editors without changing saved content', async () => {
  const s = new Session({ items: [] })
  history.replaceState(null, '', '#/settings')
  render(<App data={{ items: [] }} store={s} />)
  const user = userEvent.setup()
  await user.click(screen.getByText('Editor & Writing'))
  expect(document.querySelector('.preview-sheet [contenteditable]')).toBeNull()
  expect(s.snapshot().notes).toHaveLength(0)
  await act(() =>
    settings.update({
      spell: true,
      characters: true,
      words: false,
      reading: true,
      toolbar: 'Contextual',
      markdown: false,
      title: 'Current date',
    }),
  )
  await user.click(screen.getByRole('link', { name: 'Home' }))
  await user.click(await screen.findByText('New Note'))
  const editor = await screen.findByLabelText('Writing area')
  expect(editor.getAttribute('spellcheck')).toBe('true')
  expect(s.snapshot().draft?.note.title).toBeTruthy()
  expect(screen.getByText('0 characters · ~0 min read')).toBeTruthy()
  await user.click(screen.getByText('Keep formatting visible'))
  expect(screen.getByLabelText('Formatting')).toBeTruthy()
  const before = s.snapshot().draft
  await act(() => settings.update({ font: 'Monospace', size: 23 }))
  expect(s.snapshot().draft).toBe(before)
  expect(screen.getByLabelText('Writing area')).toBe(editor)
  fireEvent.keyDown(window, { ctrlKey: true, shiftKey: true, key: 'N' })
  await screen.findByLabelText('Entry title')
  await waitFor(() =>
    expect(screen.getByLabelText('Writing area').getAttribute('spellcheck')).toBe('true'),
  )
  expect(s.snapshot().notes).toHaveLength(2)
})

it('previews eligible Trash and requires typed confirmation before committing, then resets safely', async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  const now = Date.now()
  const old = {
    id: 'old',
    status: 'trash' as const,
    revision: 2,
    title: '',
    text: '',
    created: 1,
    modified: 2,
    tags: [],
    notebook: '',
    folder: '',
    favorite: false,
    lifecycle: {
      deletedAt: now - 31 * 86400000,
      archivedAt: null,
      bodyRevision: 1,
      fromArchive: false,
    },
  }
  const s = new Session({ items: [], notes: [old, { ...old, id: 'safe', status: 'archived' }] })
  history.replaceState(null, '', '#/settings')
  render(<App data={{ items: [] }} store={s} />)
  const user = userEvent.setup()
  await user.click(screen.getByText('Data & Recovery'))
  const select = screen.getByLabelText(/Automatically delete Trash/)
  await user.selectOptions(select, '30')
  expect(screen.getByText(/1 document will be permanently deleted now/)).toBeTruthy()
  expect(s.snapshot().retention).toBe(0)
  expect((screen.getByText('Enable cleanup') as HTMLButtonElement).disabled).toBe(true)
  await user.click(screen.getByText('Cancel'))
  expect(s.snapshot().notes).toHaveLength(2)
  await user.selectOptions(select, '30')
  await user.type(screen.getByLabelText(/Type DELETE/), 'DELETE')
  await user.click(screen.getByText('Enable cleanup'))
  await waitFor(() => expect(s.snapshot().retention).toBe(30))
  await user.click(screen.getByText('Reset all preferences'))
  await user.click(screen.getByText('Reset'))
  await waitFor(() => expect(s.snapshot().retention).toBe(0))
  expect(s.snapshot().notes.map((n) => n.id)).toEqual(['safe'])
})
