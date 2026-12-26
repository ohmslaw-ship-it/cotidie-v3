import { afterEach, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { sampleWorkspace } from '../dev/fixtures'
import { settings } from '../features/settings/store'
import { defaults } from '../features/settings/model'

afterEach(async () => {
  cleanup()
  history.replaceState(null, '', '/')
  await settings.update(defaults)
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
