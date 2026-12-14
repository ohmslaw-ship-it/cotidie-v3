import { useEffect, useState } from 'react'
import { ArrowRight, BookOpen, FileText } from 'lucide-react'
import { Button } from '../../components/ui'
import type { Workspace, Item } from '../../types/workspace'
import { Highlights } from './Highlights'
import { Prompt, Week } from './Context'
import { activity, greeting } from './model'

function Greeting({ now, name }: { now: Date; name?: string }) {
  return (
    <section className="greeting flex flex-col justify-center">
      <time>
        {now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
      </time>
      <h1>{greeting(now, name)}</h1>
      <p>Capture ideas, reflect on your day, and keep your thoughts in one place.</p>
    </section>
  )
}
function QuickAction({ kind, onClick }: { kind: Item['kind']; onClick: () => void }) {
  const notes = kind === 'Notes'
  const Icon = notes ? FileText : BookOpen
  return (
    <Button className={'action ' + (notes ? 'primary' : '')} onClick={onClick}>
      <span>
        <Icon />
      </span>
      <span className="grow">
        <b>{notes ? 'New Note' : 'New Journal Entry'}</b>
        <small>
          {notes
            ? 'Jot down ideas, plans, or anything.'
            : 'Reflect, unwind, and document your day.'}
        </small>
      </span>
      <ArrowRight />
    </Button>
  )
}

export function Home({
  data,
  open,
  start,
}: {
  data: Workspace
  open: (item: Item) => void
  start: (kind: Item['kind'], prompt?: string) => void
}) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="home">
      <div className="center-pane">
        <Greeting now={now} name={data.name} />
        <div className="pair actions">
          <QuickAction kind="Notes" onClick={() => start('Notes')} />
          <QuickAction kind="Journal" onClick={() => start('Journal')} />
        </div>
        <div className="pair lists">
          <Highlights kind="Notes" items={data.items} now={now} open={open} />
          <Highlights kind="Journal" items={data.items} now={now} open={open} />
        </div>
      </div>
      <aside className="context" aria-label="Reflection and activity">
        <Prompt now={now} write={(prompt) => start('Journal', prompt)} />
        <Week {...activity(data.items, now)} />
      </aside>
    </div>
  )
}
