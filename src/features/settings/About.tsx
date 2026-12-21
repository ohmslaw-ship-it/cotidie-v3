import { useEffect, useState } from 'react'
import { desktopInfo, native } from '../../repositories/settings'
import { version, bundle } from '../../../src-tauri/tauri.conf.json'

export function About() {
  const [[appVersion, runtime], setInfo] = useState<[string, string | null]>([version, null])
  const [text, setText] = useState('')
  useEffect(() => {
    if (native)
      void desktopInfo()
        .then(setInfo)
        .catch(() => {})
  }, [])
  return (
    <section className="card">
      <h2>cotidie</h2>
      <p>
        Version {appVersion} · {import.meta.env.DEV ? 'Development' : 'Pre-release'} ·{' '}
        {native ? 'Windows desktop · x64' : 'Browser preview'}
      </p>
      <p>Publisher (provisional) · {bundle.publisher}</p>
      <p>
        A local-first workspace for notes, journaling and reflection. The desktop app uses Tauri and
        Microsoft Edge WebView2{runtime ? ' ' + runtime : ''}.
      </p>
      <h2>Third-party software</h2>
      <p>React, Tiptap, Tauri, Lucide, Inter, SQLite and other components.</p>
      {import.meta.env.PROD && (
        <details
          onToggle={(event) => {
            if (!event.currentTarget.open || text) return
            void fetch('/third-party.txt')
              .then((response) => {
                if (!response.ok) throw Error()
                return response.text()
              })
              .then(setText)
              .catch(() => setText('Notices unavailable. Check the application installation.'))
          }}
        >
          <summary>View licenses and notices</summary>
          <pre
            tabIndex={0}
            style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              maxHeight: '45vh',
              overflow: 'auto',
            }}
          >
            {text || 'Loading notices…'}
          </pre>
        </details>
      )}
    </section>
  )
}
