import { useState, useMemo } from 'react'
import { usePrefs } from '../../features/settings/store'
import { Button } from '../ui'
import { useEditorState, useEditor, EditorContent, type JSONContent } from '@tiptap/react'
import type { Node } from '@tiptap/pm/model'
import { extensions } from './document'
import { Find } from './Find'
import { Formatting } from './Formatting'

// Mount with a document key to isolate history, selection and pending transactions.
export function DocumentEditor({
  focus = false,
  content,
  change,
  editable,
  track,
}: {
  focus?: boolean
  track: (work: () => Promise<void>) => void
  editable: boolean
  content: JSONContent
  change: (doc: Node) => void
}) {
  const p = usePrefs()
  const [expanded, expand] = useState(false)
  const editor = useEditor({
    enableInputRules: p.markdown,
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
        spellcheck: String(p.spell),
      },
      handleClick: (_, __, event) => {
        if ((event.target as Element)?.closest('a:not([download])')) event.preventDefault()
        return false
      },
    },
    onUpdate: ({ editor }) => change(editor.state.doc),
  })
  const doc = useEditorState({
    editor,
    selector: ({ editor }) => editor?.state.doc,
    equalityFn: Object.is,
  })
  const selected = useEditorState({
    editor,
    selector: ({ editor }) => !editor?.state.selection.empty,
  })
  const stats = (!focus || p.focusStats) && (p.words || p.characters || p.reading)
  const counts = useMemo(() => {
    if (!stats) return null
    const text = doc?.textBetween(0, doc.content.size, '\n') ?? ''
    return {
      words: text.match(/\S+/gu)?.length ?? 0,
      characters: p.characters ? Array.from(text).length : 0,
    }
  }, [doc, p.characters, stats])
  return (
    editor && (
      <>
        {counts && (
          <small className="statistics">
            {[
              p.words && counts.words + ' words',
              p.characters && counts.characters + ' characters',
              p.reading && '~' + Math.ceil(counts.words / 200) + ' min read',
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        )}
        {editable && (!focus || p.focusTools) && (
          <>
            {p.toolbar === 'Contextual' && (
              <Button aria-pressed={expanded} onClick={() => expand(!expanded)}>
                Keep formatting visible
              </Button>
            )}
            {(p.toolbar !== 'Contextual' || expanded || selected) && (
              <Formatting editor={editor} track={track} />
            )}
          </>
        )}
        {editable && doc && <Find editor={editor} doc={doc} />}
        <EditorContent className="paper" editor={editor} />
      </>
    )
  )
}
