export type Item = {
  id: string
  kind: 'Notes' | 'Journal'
  title: string
  preview: string
  created: number
  modified: number
  favorite?: boolean
  tags: string[]
}
export interface Workspace {
  name?: string
  items: readonly Item[]
  sample?: boolean
}
