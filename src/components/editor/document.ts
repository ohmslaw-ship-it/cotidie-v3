import { Media, validMedia } from './media'
import { getSchema, type JSONContent } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import type { Node } from '@tiptap/pm/model'

export function safeLink(value: string) {
  try {
    return /^https?:\/\//i.test(value) && !!new URL(value).hostname
  } catch {
    return false
  }
}
export const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    trailingNode: false,
    link: { openOnClick: false, autolink: false, linkOnPaste: false, isAllowedUri: safeLink },
  }),
  Media,
  TaskList,
  TaskItem.configure({ nested: true }),
]
const schema = getSchema(extensions)
export const blank: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] }
export function validate(content: JSONContent) {
  const doc = schema.nodeFromJSON(content)
  if (doc.type !== schema.topNodeType) throw Error('Invalid document')
  doc.check()
  if (doc.content.size === 0) throw Error('Missing content')
  doc.descendants((node) => {
    if (
      node.type.name === 'media' &&
      (!validMedia(node.attrs.src) || typeof node.attrs.name !== 'string')
    )
      throw Error('Invalid media')
    if (node.type.name === 'heading' && ![1, 2, 3].includes(node.attrs.level))
      throw Error('Invalid heading')
    for (const mark of node.marks)
      if (mark.type.name === 'link' && !safeLink(mark.attrs.href)) throw Error('Invalid link')
  })
  return doc
}
export function serialize(doc: Node) {
  return {
    content: doc.toJSON() as JSONContent,
    text: doc.textBetween(0, doc.content.size, '\n', '\n'),
  }
}
