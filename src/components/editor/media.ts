import { Node, type Editor } from '@tiptap/core'
export function validMedia(src: string) {
  return (
    typeof src === 'string' &&
    /^data:(image\/(png|jpeg|webp|gif)|application\/octet-stream);base64,[a-zA-Z0-9+/]+=*$/.test(
      src,
    )
  )
}
// Deliberately omit HTML import rules. Only explicit local file selections add media.
export const Media = Node.create({
  name: 'media',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return { src: { default: '' }, name: { default: '' } }
  },
  renderHTML({ node }) {
    const { src, name } = node.attrs
    if (!validMedia(src)) return ['span', {}, 'Unavailable file']
    if (src.startsWith('data:image/')) return ['img', { src, alt: name, title: name }]
    return ['a', { href: src, download: name, class: 'attachment' }, '↓ ' + name]
  },
})
export async function insertFile(editor: Editor, file: File, image: boolean) {
  if (file.size === 0 || file.size > 8 * 1024 * 1024) throw Error()
  if (image && !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw Error()
  let bytes = file.size
  editor.state.doc.descendants((n) => {
    if (n.type.name === 'media') {
      const src: string = n.attrs.src
      bytes +=
        (src.length - src.indexOf(',') - 1) * 0.75 -
        (src.endsWith('==') ? 2 : src.endsWith('=') ? 1 : 0)
    }
  })
  if (bytes > 12 * 1024 * 1024) throw Error()
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onabort = reject
    reader.onload = () => resolve(String(reader.result))
    reader.readAsDataURL(image ? file : new Blob([file], { type: 'application/octet-stream' }))
  })
  if (image) {
    const img = new Image()
    img.src = src
    await img.decode()
  }
  if (
    editor.isDestroyed ||
    !validMedia(src) ||
    !editor
      .chain()
      .focus()
      .insertContentAt(editor.state.selection.to, [
        { type: 'media', attrs: { name: file.name, src } },
        { type: 'paragraph' },
      ])
      .run()
  )
    throw Error()
}
