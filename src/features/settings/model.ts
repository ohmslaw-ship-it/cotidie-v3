import { shortcuts, validBindings } from './shortcuts'
const choice = <T extends string>(...values: T[]) => ({
  initial: values[0]!,
  valid: (x: unknown) => values.includes(x as T),
  values,
})
const toggle = (initial: boolean) => ({ initial, valid: (x: unknown) => typeof x === 'boolean' })
const range = (initial: number, min: number, max: number, step = 1) => ({
  initial,
  valid: (x: unknown) =>
    typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max && x % step === 0,
})
const field = (pattern: RegExp, initial = '') => ({
  initial,
  valid: (x: unknown) => typeof x === 'string' && pattern.test(x),
})
const id = field(/^([a-f0-9-]{36})?$/i)
function historyList(max: number, pattern: RegExp) {
  return {
    initial: [] as string[],
    valid: (x: unknown) =>
      Array.isArray(x) &&
      x.length <= max &&
      new Set(x).size === x.length &&
      x.every((v) => typeof v === 'string' && pattern.test(v) && v.trim()),
  }
}
export const registry = {
  name: field(/^[^\p{Cc}]{0,48}$/u),
  startup: choice('Home', 'Notes', 'Journal', 'Calendar', 'Last used workspace'),
  remember: toggle(true),
  rememberSearch: toggle(true),
  searches: historyList(10, /^[^\p{Cc}]{1,256}$/u),
  opened: historyList(5, /^[a-z0-9-]{1,64}$/i),
  geometry: toggle(true),
  minimize: toggle(false),
  close: toggle(false),
  date: choice('System', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'Long date'),
  time: choice('System', '12-hour', '24-hour'),
  scale: range(100, 85, 125, 5),
  sidebarCollapsed: toggle(false),
  density: choice('Comfortable', 'Compact', 'Spacious'),
  motion: choice('Follow System', 'Reduce motion', 'Allow motion'),
  font: choice('Automatic', 'Sans-serif', 'Serif', 'Monospace'),
  size: range(16, 12, 28),
  line: choice('Normal', 'Compact', 'Relaxed'),
  paragraph: choice('Normal', 'Compact', 'Relaxed'),
  width: choice('Comfortable', 'Narrow', 'Wide', 'Full width'),
  spell: toggle(false),
  words: toggle(true),
  characters: toggle(false),
  reading: toggle(false),
  markdown: toggle(true),
  toolbar: choice('Always visible', 'Contextual'),
  focusSidebar: toggle(false),
  focusTools: toggle(true),
  focusStats: toggle(false),
  title: choice('Untitled', 'Current date'),
  journal: choice('Today', 'Last opened entry'),
  prompts: toggle(true),
  systemWeek: toggle(false),
  calendar: choice('Current month', 'Last viewed month'),
  weeks: toggle(false),
  noteMarks: toggle(true),
  journalMarks: toggle(true),
  greeting: toggle(true),
  quick: toggle(true),
  recent: toggle(true),
  highlights: toggle(true),
  reflection: toggle(true),
  activity: toggle(true),
  desktop: toggle(false),
  sound: toggle(false),
  reminder: toggle(false),
  at: field(/^([01]\d|2[0-3]):[0-5]\d$/, '20:00'),
  keys: { initial: shortcuts, valid: validBindings },
  last: choice('Home', 'Notes', 'Journal', 'Calendar', 'Tags', 'Archive', 'Settings'),
  noteId: id,
  journalId: id,
  month: field(/^((?!0000)\d{4}-(0[1-9]|1[0-2]))?$/),
}
export type Key = keyof typeof registry
export type Prefs = { [K in Key]: (typeof registry)[K]['initial'] }
export const groups = {
  General: [
    'name',
    'startup',
    'remember',
    'rememberSearch',
    'searches',
    'opened',
    'geometry',
    'minimize',
    'close',
    'date',
    'time',
    'last',
    'noteId',
    'journalId',
  ],
  Appearance: ['scale', 'density', 'motion', 'sidebarCollapsed'],
  'Editor & Writing': [
    'font',
    'size',
    'line',
    'paragraph',
    'width',
    'spell',
    'words',
    'characters',
    'reading',
    'markdown',
    'toolbar',
    'focusSidebar',
    'focusTools',
    'focusStats',
    'title',
  ],
  'Journal & Calendar': [
    'journal',
    'prompts',
    'systemWeek',
    'calendar',
    'weeks',
    'noteMarks',
    'journalMarks',
    'month',
  ],
  'Home & Dashboard': ['greeting', 'quick', 'recent', 'highlights', 'reflection', 'activity'],
  Notifications: ['desktop', 'sound', 'reminder', 'at'],
  'Keyboard Shortcuts': ['keys'],
  'Data & Recovery': [],
  About: [],
} as const satisfies Record<string, readonly Key[]>
export type Group = keyof typeof groups
export function normalize(raw: unknown): Prefs {
  const source = { ...((raw && typeof raw === 'object' ? raw : {}) as Partial<Prefs>) }
  if (source.keys && typeof source.keys === 'object' && !('find' in source.keys))
    source.keys = { ...(source.keys as typeof shortcuts), find: shortcuts.find }
  if (source.keys?.sidebar === 'Ctrl+B')
    source.keys = { ...source.keys, sidebar: shortcuts.sidebar }
  if (source.remember === false) {
    source.opened = []
    source.noteId = source.journalId = ''
  }
  if (source.rememberSearch === false) source.searches = []
  return Object.fromEntries(
    (Object.keys(registry) as Key[]).map((k) => [
      k,
      registry[k].valid(source[k]) ? source[k] : registry[k].initial,
    ]),
  ) as Prefs
}
export const defaults = normalize({})
export function resetValues(category?: Group) {
  return category
    ? (Object.fromEntries(groups[category].map((k) => [k, defaults[k]])) as Partial<Prefs>)
    : defaults
}
export function firstDay(system: boolean, stored: number) {
  if (!system) return stored
  const l = new Intl.Locale(navigator.language) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number }
    weekInfo?: { firstDay: number }
  }
  return (l.getWeekInfo?.().firstDay ?? l.weekInfo?.firstDay ?? 1) % 7
}
