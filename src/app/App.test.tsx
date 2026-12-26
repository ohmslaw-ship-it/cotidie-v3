import { afterEach, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { sampleWorkspace } from '../dev/fixtures'
import { destinations } from './routes'

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
})
it('shows empty states and keeps navigation available across routes', async () => {
  const user = userEvent.setup()
  render(<App data={{ items: [] }} />)
  expect(screen.getByText('No recent notes yet.')).toBeTruthy()
  expect(screen.getByText('No journal entries yet.')).toBeTruthy()
  expect(screen.queryByText('Sample data')).toBeNull()
  const scene = document.querySelector('.shell > .landscapes img')
  expect(scene).toBeTruthy()
  expect(document.querySelector('.greeting img')).toBeNull()
  for (const name of destinations) {
    const link = screen.getByRole('link', { name })
    await user.click(link)
    await waitFor(() => expect(link.getAttribute('aria-current')).toBe('page'))
    const level = name === 'Home' ? 'immersive' : name === 'Journal' ? 'moderate' : 'subtle'
    expect(document.querySelector(`.landscapes[data-level="${level}"] img`)).toBe(scene)
  }
})
it('refreshes a prompt and passes it to the journal entry', async () => {
  const user = userEvent.setup()
  render(<App data={{ items: [] }} />)
  const prompt = document.querySelector('[aria-live]')!
  const before = prompt.textContent
  await user.click(screen.getByLabelText('Refresh prompt'))
  expect(prompt.textContent).not.toBe(before)
  await user.click(screen.getByText('Write in Journal'))
  expect(await screen.findByText(prompt.textContent!)).toBeTruthy()
  expect((await screen.findByLabelText('Writing area')).textContent).toBe('')
})
it('focuses search by shortcut, matches tags and navigates results', async () => {
  const user = userEvent.setup()
  render(<App data={sampleWorkspace(new Date())} />)
  await user.keyboard('{Control>}k{/Control}design')
  const search = screen.getByRole('combobox')
  expect(document.activeElement).toBe(search)
  expect(screen.getAllByRole('option')).toHaveLength(3)
  await user.keyboard('{ArrowDown}')
  expect(search.getAttribute('aria-activedescendant')).toBe('match-1')
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('listbox')).toBeNull()
})

it('browses without creating records, then saves a backdated entry and updates Home', async () => {
  const user = userEvent.setup()
  render(<App data={{ items: [] }} />)
  await user.click(screen.getByRole('link', { name: 'Journal' }))
  await user.click(await screen.findByLabelText('Previous month'))
  await user.click(document.querySelector<HTMLButtonElement>('.month-grid button:not(.outside)')!)
  expect(document.querySelectorAll('.note-row')).toHaveLength(0)
  await user.click(screen.getByText('Begin writing'))
  await user.type(await screen.findByLabelText('Entry title'), 'A quiet day')
  expect(screen.queryByLabelText('Dismiss prompt')).toBeNull()
  await user.click(screen.getByRole('link', { name: 'Home' }))
  expect(await screen.findByText('A quiet day')).toBeTruthy()
  expect(document.querySelector('.week p:last-of-type strong')?.textContent).toBe('1')
  await user.click(screen.getByLabelText('View all Journal'))
  expect(await screen.findByText('All Entries')).toBeTruthy()
  await user.click(screen.getByText('A quiet day'))
  expect(((await screen.findByLabelText('Entry title')) as HTMLInputElement).value).toBe(
    'A quiet day',
  )
})
