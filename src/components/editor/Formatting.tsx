import { insertFile } from './media'
import { useState } from 'react'
import { type Editor, useEditorState } from '@tiptap/react'
import {
  Search,
  ImagePlus,
  Paperclip,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code,
  Link,
  Undo2,
  Redo2,
  type LucideIcon,
} from 'lucide-react'
import { Button, Tooltip } from '../ui'
import { safeLink } from './document'

function tool(
  Icon: LucideIcon,
  label: string,
  action: () => void,
  active?: boolean,
  disabled = false,
) {
  return (
    <Tooltip label={label}>
      <Button
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={(ev) => ev.preventDefault()}
        onClick={action}
      >
        <Icon />
      </Button>
    </Tooltip>
  )
}

export function Formatting({
  editor: e,
  track,
}: {
  editor: Editor
  track: (work: Promise<void>) => void
}) {
  const [fileInput, setFileInput] = useState<HTMLInputElement | null>(null)
  const [image, setImage] = useState(false)
  const [failure, setFailure] = useState(false)
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const [url, setUrl] = useState('')
  useEditorState({ editor: e, selector: ({ transactionNumber }) => transactionNumber })
  const chain = () => e.chain().focus()
  const level = [1, 2, 3].find((level) => e.isActive('heading', { level }))
  const editLink = () => {
    setUrl(e.getAttributes('link').href ?? '')
    dialog?.showModal()
  }
  return (
    <>
      <div className="format" role="group" aria-label="Formatting">
        <select
          aria-label="Paragraph style"
          value={level ?? 0}
          onChange={(ev) => {
            const level = Number(ev.target.value) as 0 | 1 | 2 | 3
            if (level) chain().setHeading({ level }).run()
            else chain().setParagraph().run()
          }}
        >
          <option value={0}>Paragraph</option>
          {[1, 2, 3].map((n) => (
            <option key={n} value={n}>
              Heading {n}
            </option>
          ))}
        </select>
        <div>
          {tool(Search, 'Find and replace', () => window.dispatchEvent(new Event('cotidie-find')))}
          {tool(Bold, 'Bold (Ctrl+B)', () => chain().toggleBold().run(), e.isActive('bold'))}
          {tool(
            Italic,
            'Italic (Ctrl+I)',
            () => chain().toggleItalic().run(),
            e.isActive('italic'),
          )}
          {tool(
            Underline,
            'Underline (Ctrl+U)',
            () => chain().toggleUnderline().run(),
            e.isActive('underline'),
          )}
          {tool(
            Strikethrough,
            'Strike (Ctrl+Shift+S)',
            () => chain().toggleStrike().run(),
            e.isActive('strike'),
          )}
        </div>
        <div>
          {tool(
            Heading1,
            'Heading 1 (Ctrl+Alt+1)',
            () => chain().toggleHeading({ level: 1 }).run(),
            level === 1,
          )}
          {tool(
            Heading2,
            'Heading 2 (Ctrl+Alt+2)',
            () => chain().toggleHeading({ level: 2 }).run(),
            level === 2,
          )}
          {tool(
            Heading3,
            'Heading 3 (Ctrl+Alt+3)',
            () => chain().toggleHeading({ level: 3 }).run(),
            level === 3,
          )}
        </div>
        <div>
          {tool(
            List,
            'Bullets (Ctrl+Shift+8)',
            () => chain().toggleBulletList().run(),
            e.isActive('bulletList'),
          )}
          {tool(
            ListOrdered,
            'Numbers (Ctrl+Shift+7)',
            () => chain().toggleOrderedList().run(),
            e.isActive('orderedList'),
          )}
          {tool(
            ListChecks,
            'Checklist (Ctrl+Shift+9)',
            () => chain().toggleTaskList().run(),
            e.isActive('taskList'),
          )}
        </div>
        <div>
          {tool(
            Quote,
            'Quote (Ctrl+Shift+B)',
            () => chain().toggleBlockquote().run(),
            e.isActive('blockquote'),
          )}
          {tool(
            Code,
            'Code block (Ctrl+Alt+C)',
            () => chain().toggleCodeBlock().run(),
            e.isActive('codeBlock'),
          )}
          {tool(Link, 'Edit link', editLink, e.isActive('link'))}
        </div>
        <div>
          {tool(ImagePlus, 'Insert image', () => {
            setImage(true)
            const el = fileInput!
            el.setAttribute('accept', 'image/png,image/jpeg,image/gif,image/webp')
            el.click()
          })}
          {tool(Paperclip, 'Attach file', () => {
            setImage(false)
            const el = fileInput!
            el.removeAttribute('accept')
            el.click()
          })}
        </div>
        <div>
          {tool(Undo2, 'Undo (Ctrl+Z)', () => chain().undo().run(), undefined, !e.can().undo())}
          {tool(
            Redo2,
            'Redo (Ctrl+Shift+Z)',
            () => chain().redo().run(),
            undefined,
            !e.can().redo(),
          )}
        </div>
      </div>
      <input
        type="file"
        hidden
        ref={setFileInput}
        onChange={async (ev) => {
          const file = ev.target.files?.[0]
          ev.target.value = ''
          if (!file) return
          setFailure(false)
          track(insertFile(e, file, image).catch(() => setFailure(true)))
        }}
      />
      {failure && (
        <p role="alert">
          Cannot insert this file. Use a valid file up to 8 MB, with up to 12 MB per note.{' '}
          <Button onClick={() => setFailure(false)}>Dismiss</Button>
        </p>
      )}
      <dialog ref={setDialog} aria-label="Edit link">
        <form
          onSubmit={(ev) => {
            ev.preventDefault()
            dialog?.close()
            if (e.state.selection.empty && !e.isActive('link'))
              chain()
                .insertContent({
                  type: 'text',
                  text: url,
                  marks: [{ type: 'link', attrs: { href: url } }],
                })
                .run()
            else chain().extendMarkRange('link').setLink({ href: url }).run()
          }}
        >
          <label>
            Web address
            <input
              className="field"
              type="url"
              placeholder="https://"
              value={url}
              onChange={(ev) => setUrl(ev.target.value)}
            />
          </label>
          <Button type="submit" disabled={!safeLink(url)}>
            Apply
          </Button>
          {e.isActive('link') && (
            <Button
              onClick={() => {
                dialog?.close()
                chain().extendMarkRange('link').unsetLink().run()
              }}
            >
              Remove
            </Button>
          )}
          <Button onClick={() => dialog?.close()}>Cancel</Button>
        </form>
      </dialog>
    </>
  )
}
