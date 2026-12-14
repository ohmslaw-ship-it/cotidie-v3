import { Search as Lens } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Item } from '../../types/workspace'
import { Input } from '../../components/ui'

export function matches(items: readonly Item[], text: string) {
  const query = text.trim().toLowerCase()
  return query
    ? items.filter((item) =>
        [item.title, item.text ?? item.preview, ...item.tags].some((value) =>
          value.toLowerCase().includes(query),
        ),
      )
    : []
}

export function Search({ items, open }: { items: readonly Item[]; open: (item: Item) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [index, setIndex] = useState(0)
  const results = matches(items, query).sort((a, b) => b.kind.localeCompare(a.kind))
  const visible = focused && !!query.trim()
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  function select(item: Item) {
    input.current?.blur()
    setQuery('')
    open(item)
  }
  return (
    <div className="search flex items-center relative">
      <Lens />
      <Input
        ref={input}
        type="search"
        role="combobox"
        aria-label="Global search"
        aria-controls="results"
        aria-expanded={visible}
        aria-activedescendant={visible && results[index] ? 'match-' + index : undefined}
        placeholder="Search notes, journals, tags..."
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setIndex(0)
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setQuery('')
            input.current?.blur()
          }
          if (e.key === 'Enter' && results[index]) select(results[index])
          if (results.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault()
            setIndex((index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
          }
        }}
      />
      <kbd>Ctrl + K</kbd>
      <ul id="results" role="listbox" hidden={!visible}>
        {!results.length && <li role="presentation">No matching items</li>}
        {results.map((item, i) => (
          <li
            role="option"
            id={'match-' + i}
            key={item.id}
            aria-selected={index === i}
            ref={(el) => {
              if (visible && i === index) el?.scrollIntoView?.({ block: 'nearest' })
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => select(item)}
          >
            <span className="truncate">{item.title}</span>
            <small>{item.kind}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}
