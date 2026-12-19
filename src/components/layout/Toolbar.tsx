import { Bell, PanelLeftOpen, UserRound } from 'lucide-react'
import { IconButton } from '../ui'
import { Search } from 'lucide-react'
import { usePrefs } from '../../features/settings/store'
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
  const { keys } = usePrefs()
  return (
    <header className="toolbar flex items-center">
      {collapsed && <IconButton icon={PanelLeftOpen} label="Show sidebar" onClick={restore} />}
      <button
        className="search flex items-center"
        aria-label="Global search"
        aria-haspopup="dialog"
        onClick={search}
      >
        <Search />
        <span className="truncate grow text-left">Search notes, journals, tags...</span>
        {keys.search && <kbd>{keys.search.replaceAll('+', ' + ')}</kbd>}
      </button>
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
