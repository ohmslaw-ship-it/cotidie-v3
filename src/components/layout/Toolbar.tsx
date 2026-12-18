import { Bell, PanelLeftOpen, UserRound } from 'lucide-react'
import { IconButton } from '../ui'
import { Search } from '../../features/search/Search'
import type { Item, Workspace } from '../../types/workspace'
import { href } from '../../app/routes'
export function Toolbar({
  collapsed,
  restore,
  data,
  open,
  notify,
  chooseTag,
}: {
  collapsed: boolean
  restore: () => void
  data: Workspace
  open: (item: Item) => void
  notify: () => void
  chooseTag: (id: string) => void
}) {
  return (
    <header className="toolbar flex items-center">
      {collapsed && <IconButton icon={PanelLeftOpen} label="Show sidebar" onClick={restore} />}
      <Search
        tags={data.catalog?.tags ?? []}
        chooseTag={chooseTag}
        items={data.items}
        open={open}
      />
      <div className="grow" />
      {data.sample && <small>Sample data</small>}
      <IconButton icon={Bell} label="Notifications" onClick={notify} />
      <IconButton
        icon={UserRound}
        label="Local preferences"
        onClick={() => {
          location.hash = href('Settings')
        }}
      />
    </header>
  )
}
