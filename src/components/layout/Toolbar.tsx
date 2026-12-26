import { Bell, PanelLeftOpen, Search, UserRound } from 'lucide-react'
import { IconButton } from '../ui'
import type { Workspace } from '../../types/workspace'
import { href } from '../../app/routes'
export function Toolbar({
  collapsed,
  restore,
  data,
  search,
  notify,
}: {
  collapsed: boolean
  restore: () => void
  data: Workspace
  search: () => void
  notify: () => void
}) {
  return (
    <header className="toolbar flex items-center">
      {collapsed && <IconButton icon={PanelLeftOpen} label="Show sidebar" onClick={restore} />}
      {collapsed && <IconButton icon={Search} label="Global search" onClick={search} />}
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
