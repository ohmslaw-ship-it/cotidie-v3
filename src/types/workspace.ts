export type Item = {
  id: string
  kind: 'Notes' | 'Journal'
  title: string
  date?: string
  preview: string
  text?: string
  created: number
  modified: number
  favorite?: boolean
  tags: string[]
}
export interface Workspace {
  preferences?: [number, string, number]
  notes?: import('../repositories/notes').Note[]
  name?: string
  items: readonly Item[]
  sample?: boolean
}
