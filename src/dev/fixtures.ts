import type { Item, Workspace } from '../types/workspace'

export function sampleWorkspace(now: Date): Workspace {
  const day = (offset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 9).getTime()
  const hours = (n: number) => now.getTime() - n * 3600000
  const items: Item[] = [
    {
      id: 'game',
      kind: 'Notes',
      title: 'Game Design Notes',
      preview: 'Core mechanics, references, and level ideas…',
      modified: hours(2),
      created: hours(3),
      tags: ['design'],
    },
    {
      id: 'portfolio',
      kind: 'Notes',
      title: 'Portfolio Redesign',
      preview: 'Layout ideas, color palette, and sections…',
      modified: hours(5),
      created: hours(6),
      tags: ['design'],
    },
    {
      id: 'books',
      kind: 'Notes',
      title: 'Books to Read',
      preview: 'A running list of recommendations…',
      modified: day(1),
      created: day(1),
      tags: ['books'],
    },
    {
      id: 'progress',
      kind: 'Journal',
      title: 'A Productive Day',
      preview: 'Got a lot done today and finally made progress on my project…',
      modified: day(1),
      created: day(1),
      tags: [],
    },
    {
      id: 'reset',
      kind: 'Journal',
      title: 'Reset & Refocus',
      preview: 'Took a step back, organized my thoughts, and planned the week…',
      modified: day(2),
      created: day(2),
      tags: [],
    },
    {
      id: 'ideas',
      kind: 'Notes',
      title: 'Project Ideas',
      preview: 'Ideas for next month',
      modified: day(3),
      created: day(3),
      favorite: true,
      tags: [],
    },
    {
      id: 'reading',
      kind: 'Notes',
      title: 'Reading Notes',
      preview: 'Passages to revisit',
      modified: day(4),
      created: day(4),
      favorite: true,
      tags: ['books'],
    },
    {
      id: 'daily',
      kind: 'Journal',
      title: 'Daily Journal',
      preview: 'A quiet morning',
      modified: day(3),
      created: day(3),
      favorite: true,
      tags: [],
    },
  ]
  return { name: 'Om', items, sample: true }
}
