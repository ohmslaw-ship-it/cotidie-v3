import { it, expect, afterEach } from 'vitest'
import { screen, render, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../app/App'
afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
})

it('keeps selection on the visible page and opens the filtered editor through tag search', async () => {
  // jsdom lacks native dialog methods. Edge covers modal focus and keyboard behavior.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  const user = userEvent.setup()
  const items = Array.from({ length: 52 }, (_, i) => ({
    id: 'item' + i,
    kind: 'Notes' as const,
    title: 'Note ' + i,
    modified: 100 + i,
    created: 100 + i,
    preview: '',
    tags: [],
  }))
  render(<App data={{ items }} />)
  await user.click(screen.getByRole('link', { name: 'Tags' }))
  await user.click(await screen.findByText('New Tag'))
  await user.type(screen.getByLabelText('Tag name'), 'Studio')
  await user.click(screen.getByText('Create tag'))
  await user.click(await screen.findByText('Untagged Content'))
  await user.click(screen.getByLabelText('Select all on page'))
  expect(screen.getByText(/48 selected/)).toBeTruthy()
  await user.click(screen.getByText('Next'))
  expect(screen.getByText(/0 selected/)).toBeTruthy()
  await user.click(screen.getByLabelText('Select all on page'))
  await user.type(screen.getByLabelText('Search collection'), 'Note 51')
  expect(screen.getByText(/0 selected/)).toBeTruthy()
  await user.click(await screen.findByLabelText('Select Note 51'))
  await user.click(screen.getByText('Assign Tags'))
  const modal = screen.getByRole('dialog')
  await user.click(within(modal).getByRole('checkbox'))
  await user.click(within(modal).getByText('Add to selected'))
  expect(await screen.findByText('No matching documents.')).toBeTruthy()
  await user.keyboard('{Control>}k{/Control}Studio{Enter}')
  expect(await screen.findByLabelText('View all tagged Notes')).toBeTruthy()
  await user.click(screen.getByText('Note 51'))
  expect(await screen.findByLabelText('Remove tag Studio')).toBeTruthy()
})
