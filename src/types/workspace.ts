export type Item = {
  id: string
  kind: 'Notes' | 'Journal'
  title: string
  preview: string
  text?: string
  created: number
  modified: number
  favorite?: boolean
  tags: string[]
}
export interface Workspace {
  notes?: import('../repositories/notes').Note[]
  name?: string
  items: readonly Item[]
  sample?: boolean
}
