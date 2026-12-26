import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { sampleWorkspace } from '../dev/fixtures'
import { settings } from '../features/settings/store'
import { defaults } from '../features/settings/model'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }))
})
afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  history.replaceState(null, '', '/')
  await settings.update(defaults)
})

it('keeps the scene, group choices and active route when toggling with reduced motion', async () => {
  const user = userEvent.setup()
  await settings.update({ motion: 'Reduce motion' })
  render(<App data={{ items: [] }} />)
  const scene = document.querySelector('.landscapes img')
  const library = screen.getByLabelText('Main')
  await user.click(within(library).getByText('Library'))
  await user.click(within(library).getByText('Pinned'))
  const toggle = screen.getByLabelText('Collapse sidebar')
  await user.click(toggle)
  expect(document.documentElement.dataset.motion).toBe('Reduce motion')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(settings.snapshot().sidebarCollapsed).toBe(true)
  expect(screen.getByRole('link', { name: 'Tags' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Favorite' })).toBeNull()
  expect(document.querySelector('.landscapes img')).toBe(scene)
  expect(screen.getByLabelText('Home').getAttribute('aria-current')).toBe('page')
  await user.click(toggle)
  for (const name of ['Library', 'Pinned'])
    expect(screen.getByRole('button', { name }).getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('link', { name: 'Tags' })).toBeNull()
})

it('overlays at constrained widths and restores the desktop choice without writing', async () => {
  const query = Object.assign(new EventTarget(), { matches: true })
  vi.stubGlobal('matchMedia', () => query)
  const user = userEvent.setup()
  render(<App data={{ items: [] }} />)
  const resize = (matches: boolean) =>
    act(() => {
      query.matches = matches
      query.dispatchEvent(new Event('change'))
    })
  const toggle = screen.getByLabelText('Expand sidebar')
  await user.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  await user.keyboard('{Escape}')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(settings.snapshot().sidebarCollapsed).toBe(false)
  resize(false)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  await user.click(toggle)
  resize(true)
  await user.click(toggle)
  resize(false)
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(settings.snapshot().sidebarCollapsed).toBe(true)
})

it('honors rebinding, repeat, dialogs and disabling and preserves the open editor', async () => {
  const user = userEvent.setup()
  await settings.update({ keys: { ...defaults.keys, sidebar: 'Ctrl+F3' } })
  render(<App data={{ items: [] }} />)
  await user.click(screen.getByText('New Note'))
  const editor = await screen.findByLabelText('Writing area')
  const title = screen.getByLabelText('Note title') as HTMLInputElement
  await user.type(title, 'Draft')
  const press = (repeat = false) => fireEvent.keyDown(title, { key: 'F3', ctrlKey: true, repeat })
  press(true)
  await act(() => settings.flush())
  expect(settings.snapshot().sidebarCollapsed).toBe(false)
  press()
  await screen.findByLabelText('Expand sidebar')
  expect(screen.getByLabelText('Writing area')).toBe(editor)
  expect(title.value).toBe('Draft')
  await user.click(screen.getByLabelText('Global search'))
  fireEvent.keyDown(window, { key: 'F3', ctrlKey: true })
  await user.keyboard('{Escape}')
  const toggle = screen.getByLabelText('Expand sidebar')
  act(() => toggle.focus())
  const sidebar = within(screen.getByRole('complementary'))
  expect(sidebar.getByRole('tooltip').textContent).toContain('Ctrl+F3')
  await user.keyboard('{Escape}')
  expect(sidebar.queryByRole('tooltip')).toBeNull()
  await act(() => settings.update({ keys: { ...defaults.keys, sidebar: '' } }))
  press()
  await act(() => settings.flush())
  expect(settings.snapshot().sidebarCollapsed).toBe(true)
})

it('supports keyboard, Escape, outside dismissal, filtered search and direct favorites', async () => {
  const user = userEvent.setup()
  await settings.update({ sidebarCollapsed: true })
  render(<App data={sampleWorkspace(new Date())} />)
  const trigger = screen.getByRole('button', { name: 'Favorites' })
  await user.click(trigger)
  const popup = screen.getByRole('dialog', { name: 'Favorites' })
  fireEvent.scroll(screen.getByRole('navigation', { name: 'Main' }))
  expect(popup.contains(document.activeElement)).toBe(true)
  await user.keyboard('{End}')
  expect(document.activeElement).toBe(within(popup).getByText('View all favorites'))
  await user.keyboard('{Escape}')
  expect(document.activeElement).toBe(trigger)
  await user.click(trigger)
  await user.click(screen.getByRole('main'))
  expect(screen.queryByRole('dialog')).toBeNull()
  await user.click(trigger)
  await user.click(screen.getByText('View all favorites'))
  const results = within(await screen.findByRole('region', { name: 'Results' }))
  await results.findByText('Daily Journal')
  expect(results.queryByText('Game Design Notes')).toBeNull()
  await user.click(trigger)
  await user.click(within(screen.getByRole('dialog')).getByText('Project Ideas'))
  expect(((await screen.findByLabelText('Note title')) as HTMLInputElement).value).toBe(
    'Project Ideas',
  )
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('focuses View all when empty and keeps a long second page keyboard accessible', async () => {
  const user = userEvent.setup()
  await settings.update({ sidebarCollapsed: true })
  const empty = render(<App data={{ items: [] }} />)
  await user.click(screen.getByRole('button', { name: 'Favorites' }))
  expect(within(screen.getByRole('dialog')).getByText('No favorites yet')).toBeTruthy()
  expect(screen.getByText('View all favorites')).toBe(document.activeElement)
  empty.unmount()
  const items = Array.from({ length: 7 }, (_, i) => ({
    ...sampleWorkspace(new Date()).items[0]!,
    id: String(i),
    title: 'Long '.repeat(40) + i,
    favorite: true,
  }))
  render(<App data={{ items }} />)
  await user.click(screen.getByRole('button', { name: 'Favorites' }))
  const panel = within(screen.getByRole('dialog'))
  await user.click(panel.getByLabelText('Next favorites'))
  expect(panel.getByLabelText(items[6]!.title)).toBe(document.activeElement)
  await user.keyboard('{Enter}')
  expect(((await screen.findByLabelText('Note title')) as HTMLInputElement).value).toBe(
    items[6]!.title,
  )
})

it('toggles groups independently by keyboard without navigating and keeps Add Favorite available', async () => {
  const user = userEvent.setup()
  render(<App data={{ items: [] }} />)
  const library = screen.getByRole('button', { name: 'Library' })
  const pinned = screen.getByRole('button', { name: 'Pinned' })
  expect(screen.getByText('No favorites yet')).toBeTruthy()
  library.focus()
  await user.keyboard('{Enter}')
  expect(library.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('link', { name: 'Tags' })).toBeNull()
  expect(pinned.getAttribute('aria-expanded')).toBe('true')
  await user.keyboard(' ')
  expect(screen.getByRole('link', { name: 'Tags' })).toBeTruthy()
  await user.click(pinned)
  expect(pinned.getAttribute('aria-expanded')).toBe('false')
  expect(location.hash).toBe('')
  expect(screen.getByRole('button', { name: 'Add Favorite' })).toBeTruthy()
})

it('uses the configured search binding and restores focus to the sidebar after Escape', async () => {
  const user = userEvent.setup()
  await settings.update({ keys: { ...defaults.keys, search: 'Ctrl+Shift+G' } })
  render(<App data={{ items: [] }} />)
  const trigger = screen.getByRole('button', { name: 'Global search' })
  expect(trigger.querySelector('kbd')?.textContent).toBe('Ctrl Shift G')
  await user.click(trigger)
  expect(document.activeElement).toBe(screen.getByRole('combobox'))
  await user.keyboard('{Escape}')
  expect(document.activeElement).toBe(trigger)
  await user.keyboard('{Control>}k{/Control}')
  expect(screen.queryByRole('combobox')).toBeNull()
  await user.keyboard('{Control>}{Shift>}g{/Shift}{/Control}')
  expect(screen.getByRole('combobox')).toBeTruthy()
})

it('opens filtered Full Search for both kinds of favorites and follows filter removal', async () => {
  const user = userEvent.setup()
  render(<App data={sampleWorkspace(new Date())} />)
  const favorites = screen.getByRole('button', { name: 'Favorites' })
  await user.click(favorites)
  const results = within(await screen.findByRole('region', { name: 'Results' }))
  await results.findByText('Daily Journal')
  expect(results.getByText('Project Ideas')).toBeTruthy()
  expect(results.queryByText('Game Design Notes')).toBeNull()
  expect(favorites.getAttribute('aria-current')).toBe('page')
  await user.click(screen.getByText('Clear all filters'))
  await results.findByText('Game Design Notes')
  expect(favorites.hasAttribute('aria-current')).toBe(false)
  expect(screen.getByRole('button', { name: 'Global search' }).getAttribute('aria-current')).toBe(
    'page',
  )
})

it('reveals the notebook filter repeatedly without remounting the open editor', async () => {
  const user = userEvent.setup()
  render(<App data={sampleWorkspace(new Date())} />)
  const notebooks = screen.getByRole('button', { name: 'Notebooks' })
  await user.click(notebooks)
  expect(await screen.findByLabelText('Notebook filter')).toBe(document.activeElement)
  await user.click(screen.getByText('Game Design Notes'))
  const editor = await screen.findByLabelText('Writing area')
  await user.click(screen.getByLabelText('Collapse list'))
  await user.click(notebooks)
  expect(document.activeElement).toBe(screen.getByLabelText('Notebook filter'))
  expect(screen.getByLabelText('Writing area')).toBe(editor)
  expect(screen.queryByLabelText('Show list')).toBeNull()
})

it('tracks the active recovery tab including keyboard changes and opens Appearance', async () => {
  const user = userEvent.setup()
  render(<App data={{ items: [] }} />)
  const trash = screen.getByRole('link', { name: 'Trash' })
  await user.click(trash)
  const tab = await screen.findByRole('tab', { name: /Trash/, selected: true })
  expect(trash.getAttribute('aria-current')).toBe('page')
  tab.focus()
  await user.keyboard('{ArrowLeft}')
  await waitFor(() => expect(trash.hasAttribute('aria-current')).toBe(false))
  expect(screen.getByRole('tab', { name: /Archived/, selected: true })).toBe(document.activeElement)
  await user.click(screen.getByRole('button', { name: 'Appearance settings' }))
  expect(await screen.findByRole('heading', { name: 'Appearance' })).toBeTruthy()
})

it('pages long favorite lists and opens the chosen shortcut directly', async () => {
  const user = userEvent.setup()
  const base = sampleWorkspace(new Date()).items[0]!
  const items = Array.from({ length: 15 }, (_, i) => ({
    ...base,
    id: String(i),
    title: 'Long'.repeat(50) + i,
    favorite: true,
  }))
  render(<App data={{ items }} />)
  const main = within(screen.getByRole('navigation', { name: 'Main' }))
  const title = items[14]!.title
  expect(main.queryByRole('button', { name: title })).toBeNull()
  await user.dblClick(main.getByRole('button', { name: 'Next favorites' }))
  await user.click(main.getByRole('button', { name: title }))
  expect(((await screen.findByLabelText('Note title')) as HTMLInputElement).value).toBe(title)
})
