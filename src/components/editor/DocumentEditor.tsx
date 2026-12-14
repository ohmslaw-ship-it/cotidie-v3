import { useEditor, EditorContent, type JSONContent } from '@tiptap/react'
import type { Node } from '@tiptap/pm/model'
import { extensions } from './document'
import { Formatting } from './Formatting'

// Mount with a document key to isolate history, selection and pending transactions.
export function DocumentEditor({
  content,
  change,
  editable,
  track,
}: {
  track: (work: Promise<void>) => void
  editable: boolean
  content: JSONContent
  change: (doc: Node) => void
}) {
  const editor = useEditor({
    extensions,
    content,
    editable,
    enableContentCheck: true,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': 'Writing area',
        'aria-multiline': 'true',
        spellcheck: 'false',
      },
      handleClick: (_, __, event) => {
        if ((event.target as Element)?.closest('a:not([download])')) event.preventDefault()
        return false
      },
    },
    onUpdate: ({ editor }) => change(editor.state.doc),
  })
  return (
    editor && (
      <>
        {editable && <Formatting editor={editor} track={track} />}
        <EditorContent className="paper" editor={editor} />
      </>
    )
  )
}
