'use client'
import Image from '@tiptap/extension-image'
import Youtube from '@tiptap/extension-youtube'
import { Placeholder } from '@tiptap/extensions'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Underline, Undo2, Video, type LucideIcon,
} from 'lucide-react'
import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import { MediaPicker } from '../media/picker'
import { Frame, TextField } from '../text-field'
import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import type { FieldProps } from './inputs'

/** Keeps the library id, so a replaced file also changes inside articles. */
const LibraryImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-media-id'),
        renderHTML: (attrs) => (attrs.mediaId ? { 'data-media-id': attrs.mediaId } : {}),
      },
    }
  },
})

type Ask = 'link' | 'video' | null

export function RichText({ def, value, onChange, onBlur, error }: FieldProps<string>) {
  const id = useId()
  const [picking, setPicking] = useState(false)
  const [ask, setAsk] = useState<Ask>(null)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, protocols: ['mailto', 'tel'], HTMLAttributes: { target: null, rel: null } },
      }),
      LibraryImage,
      Youtube.configure({ nocookie: true, modestBranding: true }),
      Placeholder.configure({ placeholder: 'Start writing' }),
    ],
    content: value,
    editorProps: {
      attributes: { class: 'prose-tf min-h-72 px-5 py-5 sm:px-8', role: 'textbox', 'aria-multiline': 'true', 'aria-labelledby': `${id}-label`, 'aria-describedby': `${id}-note` },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
    onBlur,
  })

  return (
    <Frame id={id} group label={def.label} help={def.help} error={error} required={def.required}>
      <div className={cn('rounded-sm border border-ink/15 bg-white focus-within:border-ink', error && 'border-brand')}>
        {editor && <Toolbar editor={editor} onImage={() => setPicking(true)} onAsk={setAsk} />}
        <EditorContent editor={editor} />
      </div>
      <MediaPicker
        open={picking}
        onOpenChange={setPicking}
        kinds={['image']}
        onChoose={([m]) =>
          m.public &&
          editor
            ?.chain()
            .focus()
            .insertContent({ type: 'image', attrs: { src: m.public.url, alt: m.alt, mediaId: m.id } })
            .run()
        }
      />
      {ask && editor && <AddressDialog kind={ask} editor={editor} onClose={() => setAsk(null)} />}
    </Frame>
  )
}

function Toolbar({ editor, onImage, onAsk }: { editor: Editor; onImage: () => void; onAsk: (ask: Ask) => void }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      link: e.isActive('link'),
      bullets: e.isActive('bulletList'),
      numbers: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  })
  const run = () => editor.chain().focus()
  const tools: ([string, LucideIcon, () => void, boolean?, boolean?] | null)[] = [
    ['Heading', Heading2, () => run().toggleHeading({ level: 2 }).run(), state.h2],
    ['Small heading', Heading3, () => run().toggleHeading({ level: 3 }).run(), state.h3],
    null,
    ['Bold', Bold, () => run().toggleBold().run(), state.bold],
    ['Italic', Italic, () => run().toggleItalic().run(), state.italic],
    ['Underline', Underline, () => run().toggleUnderline().run(), state.underline],
    ['Link', Link2, () => onAsk('link'), state.link],
    null,
    ['Bulleted list', List, () => run().toggleBulletList().run(), state.bullets],
    ['Numbered list', ListOrdered, () => run().toggleOrderedList().run(), state.numbers],
    ['Quote', Quote, () => run().toggleBlockquote().run(), state.quote],
    ['Line', Minus, () => run().setHorizontalRule().run()],
    null,
    ['Image', ImageIcon, onImage],
    ['YouTube video', Video, () => onAsk('video')],
    null,
    ['Undo', Undo2, () => run().undo().run(), undefined, !state.undo],
    ['Redo', Redo2, () => run().redo().run(), undefined, !state.redo],
  ]
  return (
    <div role="toolbar" aria-label="Formatting" className="sticky top-14 z-10 flex flex-wrap gap-0.5 rounded-t-sm border-b border-line bg-white p-1.5 lg:top-0">
      {tools.map((tool, i) => {
        if (!tool) return <span key={i} className="mx-1 w-px bg-line" aria-hidden />
        const [label, Icon, action, active, disabled] = tool
        return (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            onClick={action}
            className={cn('grid size-9 place-items-center rounded-sm transition-colors disabled:opacity-30', active ? 'bg-ink text-white' : 'hover:bg-mist')}
          >
            <Icon className="size-4" />
          </button>
        )
      })}
    </div>
  )
}

function AddressDialog({ kind, editor, onClose }: { kind: 'link' | 'video'; editor: Editor; onClose: () => void }) {
  const current = kind === 'link' ? ((editor.getAttributes('link').href as string) ?? '') : ''
  const [url, setUrl] = useState(current)
  const [error, setError] = useState('')
  const submit = () => {
    const address = url.trim()
    if (kind === 'video') {
      if (!editor.commands.setYoutubeVideo({ src: address })) return setError('Enter a YouTube address.')
    } else {
      if (!/^(\/(?!\/)|https?:\/\/|mailto:|tel:)\S+$/.test(address) && address !== '/') return setError('Enter a page path such as /contact, or a full web address.')
      const chain = editor.chain().focus().extendMarkRange('link')
      if (editor.state.selection.empty && !current) chain.insertContent({ type: 'text', text: address, marks: [{ type: 'link', attrs: { href: address } }] }).run()
      else chain.setLink({ href: address }).run()
    }
    onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={kind === 'link' ? 'Link' : 'YouTube video'}
      footer={
        <>
          {current && (
            <Button
              variant="ghost"
              className="mr-auto"
              onClick={() => {
                editor.chain().focus().extendMarkRange('link').unsetLink().run()
                onClose()
              }}
            >
              Remove link
            </Button>
          )}
          <Button onClick={submit}>{kind === 'link' ? 'Save link' : 'Add video'}</Button>
        </>
      }
    >
      <TextField
        label="Web address"
        autoFocus
        value={url}
        error={error}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          submit()
        }}
      />
    </Dialog>
  )
}
