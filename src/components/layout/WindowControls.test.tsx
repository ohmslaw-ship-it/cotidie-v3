import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { captionAction, captionState } from '../../repositories/caption'
import { Toolbar } from './Toolbar'
import { WindowControls } from './WindowControls'

vi.mock('../../repositories/caption', () => ({
  captionAction: vi.fn(),
  captionState: vi.fn(),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  delete document.documentElement.dataset.caption
})

it('only starts native actions on unused desktop space and keeps utility clicks local', () => {
  const notify = vi.fn()
  render(<Toolbar data={{ items: [], sample: true }} notify={notify} />)
  const space = document.querySelector('[data-drag-space]')!
  const move = () => fireEvent.mouseMove(window, { buttons: 1, screenX: 10 })
  fireEvent.mouseDown(space)
  move()
  document.documentElement.dataset.caption = ''
  const bell = screen.getByRole('button', { name: 'Notifications' })
  for (const target of [
    bell,
    bell.querySelector('svg')!,
    screen.getByText('Sample data'),
    screen.getByLabelText('Local preferences'),
  ]) {
    fireEvent.mouseDown(target)
    move()
    fireEvent.contextMenu(target)
  }
  fireEvent.click(bell)
  expect(notify).toHaveBeenCalledOnce()
  fireEvent.mouseDown(space)
  fireEvent.mouseUp(space)
  move()
  expect(captionAction).not.toHaveBeenCalled()
  fireEvent.mouseDown(space)
  move()
  move()
  fireEvent.doubleClick(space)
  fireEvent.contextMenu(space)
  expect(vi.mocked(captionAction).mock.calls).toEqual([['drag'], ['toggle'], ['menu']])
})

it('uses accessible caption actions and reflects maximization from Windows', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.mocked(captionState).mockResolvedValueOnce(false).mockResolvedValue(true)
  const user = userEvent.setup()
  render(<WindowControls />)
  const names = () => screen.getAllByRole('button').map((button) => button.ariaLabel)
  expect(names()).toEqual(['Minimize', 'Maximize', 'Close'])
  fireEvent(window, new Event('resize'))
  await waitFor(() => expect(names()).toEqual(['Minimize', 'Restore', 'Close']))
  await user.keyboard('{Tab}{Enter}{Tab} {Tab}{Enter}')
  expect(vi.mocked(captionAction).mock.calls).toEqual([['minimize'], ['toggle'], ['close']])
})
