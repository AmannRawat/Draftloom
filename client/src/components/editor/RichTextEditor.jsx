import { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import EditorToolbar from './EditorToolbar.jsx';

function countWords(text = '') {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export default function RichTextEditor({
  content,
  editable = true,
  onContentChange,
  onWordCountChange,
  getContentRef,
}) {
  const [wordCount, setWordCount] = useState(0);

  // Tiptap v3 StarterKit already includes Underline, Strike, History (undo/redo),
  // Headings, Bold, Italic, BulletList, OrderedList, etc.
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      TextStyle,
      Color,
      Highlight.configure({
        multicolor: true,
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
        alignments: ['left', 'center', 'right'],
      }),
      Placeholder.configure({
        placeholder: 'Start writing your document...',
      }),
    ],
    content,
    editable,
    editorProps: {
      attributes: {
        class: 'draftloom-editor focus:outline-none',
        'aria-label': 'Document content editor',
      },
    },
    onCreate({ editor: current }) {
      const words = countWords(current.getText());
      setWordCount(words);
      onWordCountChange?.(words);
    },
    onUpdate({ editor: current }) {
      const words = countWords(current.getText());
      setWordCount(words);
      onWordCountChange?.(words);
      onContentChange?.(current.getJSON());
    },
  });

  useEffect(() => {
    if (editor) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  useEffect(() => {
    if (!getContentRef) return;
    getContentRef.current = () => (editor ? editor.getJSON() : content);
    return () => {
      getContentRef.current = null;
    };
  }, [editor, content, getContentRef]);

  return (
    <div className="flex flex-col">
      <EditorToolbar editor={editor} disabled={!editable} />

      <div className="print-editor-body min-h-[58vh] px-6 py-6 sm:px-10 sm:py-8">
        <EditorContent editor={editor} />
      </div>

      <div className="no-print flex items-center justify-end border-t border-line/70 bg-canvas/50 px-4 py-1.5 text-xs text-muted">
        <span>
          {wordCount} {wordCount === 1 ? 'word' : 'words'}
        </span>
      </div>
    </div>
  );
}
