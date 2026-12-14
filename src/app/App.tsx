import { useEffect, useRef, useState } from 'react'
import type { Item, Workspace } from '../types/workspace'
import { Sidebar } from '../components/layout/Sidebar'
import { Toolbar } from '../components/layout/Toolbar'
import { Button } from '../components/ui'
import { Home } from '../features/home/Home'
import { useRoute, href } from './routes'

type Message = { title: string; detail: string }
function Notice({ message, close }: { message: Message; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="notice" onClose={close}>
      <h2 id="notice">{message.title}</h2>
      <p>{message.detail}</p>
      <Button onClick={() => ref.current?.close()}>Close</Button>
    </dialog>
  )
}
export function App({ data }: { data: Workspace }) {
  const route = useRoute()
  const [message, setMessage] = useState<Message>()
  const [intent, setIntent] = useState<{ hash: string; prompt?: string }>()
  useEffect(() => {
    const clear = () =>
      setIntent((current) => (current?.hash === location.hash ? current : undefined))
    window.addEventListener('hashchange', clear)
    return () => window.removeEventListener('hashchange', clear)
  }, [])
  function start(kind: Item['kind'], prompt?: string) {
    const hash = href(kind)
    setIntent({ hash, prompt })
    location.hash = hash
  }
  const open = (item: Item) => setMessage({ title: item.title, detail: item.preview })
  return (
    <div className="shell">
      <Sidebar
        active={route}
        favorites={data.items.filter((i) => i.favorite)}
        open={open}
        add={() =>
          setMessage({
            title: 'Add Favorite',
            detail: 'Adding favorites will be available with the writing workspace.',
          })
        }
      />
      <div className="workspace">
        <Toolbar
          data={data}
          open={open}
          notify={() => setMessage({ title: 'Notifications', detail: 'No notifications.' })}
        />
        <main key={route}>
          {route === 'Home' ? (
            <Home data={data} open={open} start={start} />
          ) : (
            <section className="development">
              <small>In development</small>
              <h1>{route}</h1>
              {intent?.prompt && <blockquote>{intent.prompt}</blockquote>}
              <p>
                {route === 'Notes' || route === 'Journal'
                  ? 'The editor is not available yet. Nothing has been created.'
                  : route + ' is planned for a later phase.'}
              </p>
              <a href={href('Home')}>Back to Home</a>
            </section>
          )}
        </main>
      </div>
      {message && <Notice message={message} close={() => setMessage(undefined)} />}
    </div>
  )
}
