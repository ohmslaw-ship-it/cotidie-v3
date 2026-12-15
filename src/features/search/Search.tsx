import type { Tag } from '../tags/tags'
import { TagMark } from '../tags/TagMark'
import { Search as Lens } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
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

export function Search({
  items,
  open,
  tags,
  chooseTag,
}: {
  tags: Tag[]
  chooseTag: (id: string) => void
  items: readonly Item[]
  open: (item: Item) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [index, setIndex] = useState(0)
  const key = query.trim().toLowerCase()
  const [limit, setLimit] = useState(100)
  const results = useMemo(
    () =>
      key
        ? [
            ...tags
              .filter((t) => !t.deleted && t.name.toLowerCase().includes(key))
              .sort(
                (a, b) =>
                  Number(b.name.toLowerCase() === key) - Number(a.name.toLowerCase() === key),
              )
              .map((t) => ({ id: t.id, title: t.name, kind: 'Tag' as const })),
            ...matches(items, query).sort((a, b) => b.kind.localeCompare(a.kind)),
          ]
        : [],
    [items, tags, key, query],
  )
  const visible = focused && !!query.trim()
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    if (visible) document.getElementById('match-' + index)?.scrollIntoView?.({ block: 'nearest' })
  }, [index, visible, key])
  function select(item: (typeof results)[number]) {
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    setQuery('')
    if (item.kind === 'Tag') chooseTag(item.id)
    else open(item)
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
          setLimit(100)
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
            const next =
              (index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
            setIndex(next)
            if (next >= limit) setLimit(next + 100)
          }
        }}
      />
      <kbd>Ctrl + K</kbd>
      <ul
        id="results"
        role="listbox"
        hidden={!visible}
        onScroll={(e) => {
          const el = e.currentTarget
          if (limit < results.length && el.scrollHeight - el.scrollTop - el.clientHeight < 50)
            setLimit(limit + 100)
        }}
      >
        {!results.length && <li role="presentation">No matching items</li>}
        {visible &&
          results.slice(0, limit).map((item, i) => (
            <li
              role="option"
              id={'match-' + i}
              key={item.kind + item.id}
              aria-selected={index === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(item)}
            >
              <span className="truncate">
                {item.kind === 'Tag' ? (
                  <TagMark name={item.title} />
                ) : (
                  item.tags
                    .filter((t) => t.toLowerCase().includes(key))
                    .slice(0, 2)
                    .map((t) => <TagMark key={t} name={t} />)
                )}{' '}
                {item.title}
              </span>
              <small>{item.kind}</small>
            </li>
          ))}
      </ul>
    </div>
  )
}
