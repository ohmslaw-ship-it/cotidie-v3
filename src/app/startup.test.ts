import { expect, it } from 'vitest'
import { startupMessage } from './startup'
it('shows recovery guidance without echoing arbitrary startup errors', () => {
  expect(startupMessage('Storage busy.')).toContain('retry')
  expect(startupMessage('Cannot create local data directory.')).toContain('permissions')
  for (const failure of [
    'sample payload',
    new Error('sample payload'),
    'Windows could not protect or unlock this record.',
  ]) {
    expect(startupMessage(failure)).not.toContain('sample payload')
    expect(startupMessage(failure)).toContain('recovery')
  }
})
