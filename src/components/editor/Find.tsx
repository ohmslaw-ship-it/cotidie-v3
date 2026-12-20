import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { ChevronUp, ChevronDown, X } from 'lucide-react'
import { Button, IconButton } from '../ui'
import { Modal } from '../ui/Modal'
import {
  decorate,
  findText,
  highlights,
  key,
  replace,
  replacementIssue,
  matchLimit,
  highlightLimit,
} from './findText'

export function Find({ editor, doc }: { editor: Editor; doc: Node }) {
  const [shown, show] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const [options, set] = useState({ query: '', whole: false, sensitive: false })
  const [index, move] = useState(0)
  const [text, change] = useState('')
  const [confirm, ask] = useState<Node>()
  const matches = useMemo(() => (shown ? findText(doc, options) : []), [shown, doc, options])
  const current = Math.min(index, matches.length - 1)
  const overflow = matches.length > matchLimit
  const issue = replacementIssue(matches.length, text)
  useEffect(() => {
    function open() {
      show(true)
      input.current?.select()
    }
    window.addEventListener('cotidie-find', open)
    return () => window.removeEventListener('cotidie-find', open)
  }, [])
  useLayoutEffect(() => {
    if (!shown || editor.isDestroyed) return
    editor.registerPlugin(highlights)
    input.current?.focus()
    return () => {
      if (!editor.isDestroyed) editor.unregisterPlugin(key)
    }
  }, [editor, shown])
  useLayoutEffect(() => {
    if (!shown || editor.isDestroyed || editor.state.doc !== doc) return
    decorate(editor, matches, current)
    editor.view.dom.querySelector('.find-current')?.scrollIntoView?.({ block: 'center' })
  }, [editor, doc, shown, matches, current])
  function close() {
    show(false)
    editor.commands.focus()
  }
  function next(delta: number) {
    if (!overflow && matches.length) move((current + delta + matches.length) % matches.length)
  }
  function apply(all: boolean) {
    ask(undefined)
    const end = replace(editor, confirm ?? doc, options, all ? 'all' : current, text)
    if (end !== undefined) {
      const position = all ? 0 : findText(editor.state.doc, options).findIndex((m) => m.from >= end)
      move(Math.max(0, position))
    }
  }
  if (!shown) return null
  return (
    <section
      className="find-bar"
      aria-label="Find and replace"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || confirm) return
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
        if (e.key === 'Enter' && e.target === input.current) {
          e.preventDefault()
          next(e.shiftKey ? -1 : 1)
        }
      }}
    >
      <div className="search-line">
        <input
          ref={input}
          aria-label="Find in document"
          autoComplete="off"
          spellCheck={false}
          maxLength={256}
          placeholder="Find in document"
          value={options.query}
          onChange={(e) => {
            move(0)
            set({ ...options, query: e.target.value })
          }}
        />
        <span role="status">{overflow ? '100,000+' : current + 1 + ' of ' + matches.length}</span>
        <IconButton icon={ChevronUp} label="Previous match" onClick={() => next(-1)} />
        <IconButton icon={ChevronDown} label="Next match" onClick={() => next(1)} />
        <label>
          <input
            type="checkbox"
            checked={options.sensitive}
            onChange={() => {
              move(0)
              set({ ...options, sensitive: !options.sensitive })
            }}
          />{' '}
          Match case
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.whole}
            onChange={() => {
              move(0)
              set({ ...options, whole: !options.whole })
            }}
          />{' '}
          Whole word
        </label>
        <Button
          onClick={() => {
            set({ ...options, query: '' })
            move(0)
            input.current?.focus()
          }}
        >
          Clear
        </Button>
        <IconButton icon={X} label="Close find" onClick={close} />
      </div>
      <div className="search-line">
        <input
          aria-label="Replace with"
          placeholder="Replace with"
          autoComplete="off"
          spellCheck={false}
          value={text}
          maxLength={4096}
          onChange={(e) => change(e.target.value)}
        />
        <Button disabled={overflow || !matches.length} onClick={() => apply(false)}>
          Replace
        </Button>
        <Button
          disabled={!!issue || !matches.length}
          onClick={() => (matches.length >= 10 ? ask(doc) : apply(true))}
        >
          Replace all ({overflow ? '100,000+' : matches.length})
        </Button>
      </div>
      {(issue || matches.length > highlightLimit) && (
        <small role="status">{issue ?? 'Highlighting matches near the current result.'}</small>
      )}
      {confirm && (
        <Modal title="Replace all matches?" close={() => ask(undefined)}>
          <p>
            {confirm === doc
              ? 'Change ' + matches.length + ' occurrences in this document.'
              : 'The document changed. Check matches again.'}
          </p>
          <Button onClick={() => ask(undefined)}>Cancel</Button>
          <Button disabled={confirm !== doc} onClick={() => apply(true)}>
            Replace all
          </Button>
        </Modal>
      )}
    </section>
  )
}
