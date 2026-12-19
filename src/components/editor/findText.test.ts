import { it, expect } from 'vitest'
import { Editor } from '@tiptap/core'
import { extensions, validate } from './document'
import { decorate, findText, highlights, replace } from './findText'

const options = { query: 'hello', sensitive: false, whole: false }
const media = { type: 'media', attrs: { name: 'hello.jpg', src: 'data:image/jpeg;base64,QQ==' } }
const body = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [
        { type: 'text', text: 'Hel', marks: [{ type: 'bold' }] },
        { type: 'text', text: 'lo', marks: [{ type: 'italic' }] },
      ],
    },
    media,
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'hello',
          marks: [{ type: 'link', attrs: { href: 'https://example.org' } }],
        },
        { type: 'text', text: ' helloé hel' },
        { type: 'hardBreak' },
        { type: 'text', text: 'lo' },
      ],
    },
  ],
}
it('matches across marks but not across blocks, hard breaks or atom attributes', () => {
  const doc = validate(body)
  expect(findText(doc, options)).toHaveLength(3)
  expect(findText(doc, { ...options, sensitive: true })).toHaveLength(2)
  expect(findText(doc, { ...options, whole: true })).toHaveLength(2)
  expect(findText(doc, { ...options, query: 'hellohello' })).toHaveLength(0)
})
it('keeps decorations temporary and replaces marked text together with one undo and redo', () => {
  let updates = 0
  const e = new Editor({
    extensions,
    content: body,
    onUpdate: () => {
      updates++
    },
  })
  try {
    const doc = e.state.doc
    e.registerPlugin(highlights)
    decorate(e, findText(doc, options), 0)
    expect(e.view.dom.querySelectorAll('.find-current')).toHaveLength(2)
    expect(e.state.doc).toBe(doc)
    expect(updates).toBe(0)
    replace(e, doc, options, 'all', 'Day')
    expect(updates).toBe(1)
    expect(e.state.doc.child(0).firstChild?.marks[0]?.type.name).toBe('bold')
    expect(e.state.doc.child(1).eq(doc.child(1))).toBe(true)
    expect(e.state.doc.child(2).firstChild?.marks[0]?.attrs.href).toBe('https://example.org')
    expect(e.view.dom.querySelector('.find-current')).toBeNull()
    expect(replace(e, doc, options, 1, 'Stale')).toBeUndefined()
    const revised = e.state.doc
    expect(e.commands.undo()).toBe(true)
    expect(e.state.doc.eq(doc)).toBe(true)
    expect(e.commands.redo()).toBe(true)
    expect(e.state.doc.eq(revised)).toBe(true)
  } finally {
    e.destroy()
  }
})
it('refuses read-only replacement and supports deleting one occurrence', () => {
  const e = new Editor({ extensions, content: body, editable: false })
  try {
    expect(replace(e, e.state.doc, options, 'all', 'x')).toBeUndefined()
    e.setEditable(true)
    expect(replace(e, e.state.doc, options, 0, '')).toBe(1)
    expect(findText(e.state.doc, options)).toHaveLength(2)
    expect(e.state.doc.child(0).type.name).toBe('heading')
  } finally {
    e.destroy()
  }
})
