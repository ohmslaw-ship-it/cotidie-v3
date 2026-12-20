import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { closeHistory } from '@tiptap/pm/history'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export type Options = { query: string; whole: boolean; sensitive: boolean }
type Match = { from: number; to: number }
export const matchLimit = 100000
export const highlightLimit = 250
export function replacementIssue(count: number, text: string) {
  if (count > matchLimit) return 'Over 100,000 matches. Refine your search.'
  if (count > 10000 || (count && count * new TextEncoder().encode(text).length > 8 * 1024 * 1024))
    return 'Replace all is too large. Use a shorter replacement or refine your search.'
}
export function findText(doc: Node, { query, whole, sensitive }: Options) {
  const matches: Match[] = []
  if (!query) return matches
  const canonical = (s: string) => (sensitive ? s : s.toLowerCase().replace(/ς/g, 'σ'))
  const term = canonical(query)
  function scan(raw: string, base: number) {
    const text = canonical(raw)
    const offsets: number[] = []
    if (text.length !== raw.length) {
      let offset = 0
      for (const c of raw) {
        offsets.push(offset)
        offset += c.length
        for (let i = 1; i < canonical(c).length; i++) offsets.push(-1)
      }
      offsets.push(offset)
    }
    for (let pos = text.indexOf(term); pos >= 0 && matches.length <= matchLimit;) {
      const end = pos + term.length
      const left = offsets[pos] ?? pos,
        right = offsets[end] ?? end
      const boundary =
        !whole ||
        (!/[\p{L}\p{M}\p{N}_]$/u.test(raw.slice(Math.max(0, left - 2), left)) &&
          !/^[\p{L}\p{M}\p{N}_]/u.test(raw.slice(right, right + 2)))
      const valid = boundary && left >= 0 && right >= 0
      if (valid) matches.push({ from: base + left, to: base + right })
      pos = text.indexOf(term, valid ? end : pos + 1)
    }
  }
  doc.descendants((block, pos) => {
    if (matches.length > matchLimit) return false
    if (!block.isTextblock) return
    let raw = '',
      base = pos + 1
    block.forEach((child, offset) => {
      if (child.isText) raw += child.text
      else {
        scan(raw, base)
        raw = ''
        base = pos + 1 + offset + child.nodeSize
      }
    })
    scan(raw, base)
    return false
  })
  return matches
}

export const key = new PluginKey<DecorationSet>('document-find')
export const highlights = new Plugin({
  key,
  state: {
    init: () => DecorationSet.empty,
    apply: (tr, prev) => (tr.docChanged ? DecorationSet.empty : (tr.getMeta(key) ?? prev)),
  },
  props: { decorations: (state) => key.getState(state) },
})
export function decorate(editor: Editor, matches: Match[], current: number) {
  const { state } = editor
  const start = Math.max(0, current - Math.floor(highlightLimit / 2))
  const set = DecorationSet.create(
    state.doc,
    matches.slice(start, start + highlightLimit).map(({ from, to }, i) =>
      Decoration.inline(from, to, {
        class: i + start === current ? 'find-hit find-current' : 'find-hit',
      }),
    ),
  )
  editor.view.dispatch(state.tr.setMeta(key, set).setMeta('addToHistory', false))
}
export function replace(
  editor: Editor,
  doc: Node,
  options: Options,
  current: number | 'all',
  text: string,
) {
  if (
    editor.isDestroyed ||
    !editor.isEditable ||
    editor.state.doc !== doc ||
    editor.view.dom.closest('[inert]')
  )
    return
  const found = findText(doc, options)
  const targets = current === 'all' ? found : [found[current]!]
  if (!targets[0] || found.length > matchLimit || replacementIssue(targets.length, text)) return
  const tr = closeHistory(editor.state.tr)
  for (const { from, to } of targets.reverse()) {
    if (!text) tr.delete(from, to)
    else tr.replaceWith(from, to, doc.type.schema.text(text, doc.nodeAt(from)?.marks))
  }
  editor.view.dispatch(tr)
  editor.view.dispatch(closeHistory(editor.state.tr))
  return targets[0].from + text.length
}
