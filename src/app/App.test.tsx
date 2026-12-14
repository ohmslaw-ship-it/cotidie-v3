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
  for (const name of destinations) {
    const link = screen.getByRole('link', { name })
    await user.click(link)
    await waitFor(() => expect(link.getAttribute('aria-current')).toBe('page'))
  }
})
it('refreshes a prompt and passes it to the journal development screen', async () => {
  const user = userEvent.setup()
  render(<App data={{ items: [] }} />)
  const prompt = document.querySelector('[aria-live]')!
  const before = prompt.textContent
  await user.click(screen.getByLabelText('Refresh prompt'))
  expect(prompt.textContent).not.toBe(before)
  await user.click(screen.getByText('Write in Journal'))
  expect(await screen.findByText(/Nothing has been created/)).toBeTruthy()
  expect(document.querySelector('blockquote')?.textContent).toBe(prompt.textContent)
})
it('focuses search by shortcut, matches tags and navigates results', async () => {
  const user = userEvent.setup()
  render(<App data={sampleWorkspace(new Date())} />)
  await user.keyboard('{Control>}k{/Control}design')
  const search = screen.getByRole('combobox')
  expect(document.activeElement).toBe(search)
  expect(screen.getAllByRole('option')).toHaveLength(2)
  await user.keyboard('{ArrowDown}')
  expect(search.getAttribute('aria-activedescendant')).toBe('match-1')
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('listbox')).toBeNull()
})
