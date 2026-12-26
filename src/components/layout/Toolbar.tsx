import { Bell, UserRound } from 'lucide-react'
import { IconButton } from '../ui'
import type { Workspace } from '../../types/workspace'
import { href } from '../../app/routes'
export function Toolbar({ data, notify }: { data: Workspace; notify: () => void }) {
  return (
    <header className="toolbar flex items-center">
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
