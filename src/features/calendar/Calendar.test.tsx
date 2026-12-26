import { it, expect, afterEach, vi } from 'vitest'
import { cleanup, screen, render, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as notes from '../../repositories/notes'
import { App } from '../../app/App'
import { localDate, label, shift } from '../../components/ui/dates'
afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
  vi.restoreAllMocks()
})
const user = () => userEvent.setup()
const selected = () =>
  document.querySelector<HTMLButtonElement>('.calendar-grid [aria-pressed="true"]')!
const nav = async (u: ReturnType<typeof user>, name = 'Calendar') =>
  u.click(screen.getByRole('link', { name }))
const setup = async () => {
  const u = user()
  render(<App data={{ items: [], preferences: [0, '', 0] }} />)
  await nav(u)
  await screen.findByLabelText('Next day')
  return u
}
it('selects dates by keyboard, jumps directly and returns to today without creating', async () => {
  const u = await setup()
  expect(document.querySelector('.calendar-grid>span')?.textContent).toBe('Sun')
  // jsdom has no native modal implementation. Edge exercises the real dialog.
  const picker = document.querySelector('dialog')!
  picker.showModal = () => {
    picker.open = true
  }
  picker.close = () => {
    picker.open = false
  }
  await u.click(screen.getByLabelText(/Choose month and year/))
  await u.selectOptions(screen.getByLabelText('Month'), '12')
  fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2023' } })
  await u.click(screen.getByText('Go'))
  await u.click(screen.getByLabelText(/December 31, 2023/))
  await u.click(screen.getByLabelText('Next day'))
  expect(selected().title).toContain('January 1, 2024')
  await u.click(screen.getByLabelText('Previous day'))
  selected().focus()
  await u.keyboard('{ArrowRight}')
  await waitFor(() => expect(document.activeElement).toBe(selected()))
  expect(selected().title).toContain('January 1, 2024')
  await u.keyboard('{ArrowDown}')
  expect(selected().title).toContain('January 8, 2024')
  await u.click(screen.getByText('Today'))
  expect(selected().getAttribute('aria-current')).toBe('date')
  expect(screen.getByText('0 writing days')).toBeTruthy()
})

it('creates future journal writing, reopens it, and preserves the date across editors', async () => {
  const u = await setup()
  await u.click(screen.getByLabelText('Next day'))
  await u.click(screen.getByText('New Journal Entry'))
  await u.type(await screen.findByLabelText('Entry title'), 'Tomorrow')
  await nav(u)
  await u.click(await screen.findByText('Tomorrow'))
  expect(((await screen.findByLabelText('Entry title')) as HTMLInputElement).value).toBe('Tomorrow')
  await nav(u)
  await screen.findByText('Tomorrow')
  expect(selected().title).toContain(
    label(shift(localDate(), 1), { dateStyle: 'full' }) + ', 1 journal entry',
  )
  await u.click(screen.getByText('New Note'))
  await u.type(await screen.findByLabelText('Note title'), 'Dated')
  await nav(u)
  await screen.findByText('Dated')
  expect(selected().querySelectorAll('i')).toHaveLength(2)
  expect(selected().title).toContain('1 journal entry, 1 note')
  await u.click(screen.getByText('Dated'))
  await screen.findByLabelText('Note title')
  await u.click(screen.getByLabelText('Note actions'))
  await u.click(screen.getByText('Delete to Trash'))
  await nav(u)
  await screen.findByText('Tomorrow')
  expect(selected().title).toContain('0 notes')
  await nav(u, 'Archive')
  await u.click(await screen.findByRole('tab', { name: /Trash/ }))
  await u.click(await screen.findByText('Dated'))
  expect(screen.queryByLabelText('Writing area')).toBeNull()
  await u.click(screen.getByText('Restore'))
  await nav(u)
  await screen.findByText('Dated')
  expect(selected().title).toContain('1 journal entry, 1 note')
}, 15000)

it('leaves the selected date empty after a failed save', async () => {
  const repo = notes.repository([])!
  vi.spyOn(repo, 'save').mockRejectedValueOnce(Error())
  vi.spyOn(notes, 'repository').mockReturnValue(repo)
  const u = await setup()
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  try {
    await u.click(screen.getByLabelText('Add note'))
    await screen.findByText('Action unavailable')
    expect(selected().title).toContain('0 notes')
    expect(location.hash).toBe('#/calendar')
  } finally {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  }
})
