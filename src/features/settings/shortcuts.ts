export const commands = {
  note: ['New note', 'Ctrl+N', 'Writing', 'Application'],
  journal: ['New journal entry', 'Ctrl+Shift+N', 'Writing', 'Application'],
  search: ['Global search', 'Ctrl+K', 'Navigation', 'Application'],
  settings: ['Settings', 'Ctrl+,', 'Navigation', 'Application'],
  find: ['Find and replace', 'Ctrl+F', 'Writing', 'Active editor'],
  save: ['Save', 'Ctrl+S', 'Writing', 'Active editor'],
  focus: ['Focus mode', 'Ctrl+Shift+F', 'Writing', 'Active note'],
  sidebar: ['Toggle sidebar', 'Ctrl+B', 'Navigation', 'Outside text fields'],
} as const
export const fixedCommands = [
  ['Close dialog', 'Escape', 'Navigation', 'Dialog'],
  ['Exit focus mode', 'Escape', 'Writing', 'Focused note'],
  ['Bold', 'Ctrl+B', 'Formatting', 'Editor'],
  ['Italic', 'Ctrl+I', 'Formatting', 'Editor'],
  ['Underline', 'Ctrl+U', 'Formatting', 'Editor'],
  ['Strikethrough', 'Ctrl+Shift+S', 'Formatting', 'Editor'],
  ['Undo', 'Ctrl+Z', 'Writing', 'Editor'],
  ['Redo', 'Ctrl+Shift+Z', 'Writing', 'Editor'],
] as const
export type Command = keyof typeof commands
export const actions = Object.keys(commands) as Command[]
export type Bindings = Record<Command, string>
export const shortcuts = Object.fromEntries(actions.map((id) => [id, commands[id][1]])) as Bindings
export function allowed(key: string) {
  return /^(Ctrl\+(N|K|F|S|,|B|M|J|Q|G|;)|Ctrl\+Shift\+(N|F|K|E|J|G|Q|,)|Ctrl\+F([2-9]|10|11|12))$/.test(
    key,
  )
}
export function validBindings(x: unknown): x is Bindings {
  if (!x || typeof x !== 'object' || Object.keys(x).length !== actions.length) return false
  const keys = actions.map((a) => (x as Bindings)[a])
  if (actions.some((a) => a !== 'sidebar' && (x as Bindings)[a] === 'Ctrl+B')) return false
  const used = keys.filter(Boolean)
  return (
    keys.every((k) => k === '' || (typeof k === 'string' && allowed(k))) &&
    new Set(used).size === used.length
  )
}
export function chord(e: KeyboardEvent) {
  if (e.metaKey || e.altKey || !e.ctrlKey || e.isComposing || e.keyCode === 229) return ''
  return 'Ctrl+' + (e.shiftKey ? 'Shift+' : '') + (e.code === 'Comma' ? ',' : e.key.toUpperCase())
}
export function match(e: KeyboardEvent, keys: Bindings) {
  if (e.defaultPrevented || document.querySelector('dialog[open]')) return
  const key = chord(e)
  if (!key) return
  const id = actions.find((a) => keys[a] === key)
  if (
    (key === 'Ctrl+B' || id === 'sidebar') &&
    e.target instanceof Element &&
    e.target.closest('input,textarea,select,[contenteditable]')
  )
    return
  return id
}
