// Only known, content-free native diagnostics may reach the startup screen.
const messages = new Set([
  'Storage busy. Close other copies and retry.',
  'Cannot read this library. Preserve the data folder before seeking recovery.',
  'Cannot upgrade this library. Check your Windows account and use a compatible or newer build.',
  'Cannot initialize local storage. Check folder permissions and available disk space.',
  'Tag links are inconsistent. Preserve this database and check for older app versions.',
  'Cannot access preferences. Check storage and reopen the workspace.',
])

export function startupMessage(error: unknown) {
  if (typeof error === 'string' && messages.has(error)) return error
  if (error === 'Storage busy.') return 'Storage busy. Close other copies and retry.'
  if (
    error === 'Local data directory unavailable.' ||
    error === 'Cannot create local data directory.'
  )
    return 'Cannot access local storage. Check the Windows account, folder permissions and available space.'
  return 'Could not open your workspace. Check your Windows account and app version. Keep the data folder intact for recovery.'
}
