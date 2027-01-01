import { useEditorState } from '@tiptap/react';
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  RemoveFormatting,
  Underline,
  Undo2,
} from 'lucide-react';

function ToolbarButton({
  active = false,
  disabled = false,
  label,
  onClick,
  children,
}) {
  return (
    <button
      type="button"
      onMouseDown={(event) => {
        // Keep focus and storedMarks intact inside ProseMirror on toolbar click
        event.preventDefault();
      }}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm transition focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? 'bg-brand-soft text-brand ring-1 ring-brand/25'
          : 'text-muted hover:bg-canvas hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />;
}

const DEFAULT_TOOLBAR_STATE = {
  canUndo: false,
  canRedo: false,
  isParagraph: false,
  isH1: false,
  isH2: false,
  isH3: false,
  isBold: false,
  isItalic: false,
  isUnderline: false,
  isBulletList: false,
  isOrderedList: false,
};

export default function EditorToolbar({ editor, disabled = false }) {
  // Tiptap v3 does not re-render React on transactions by default;
  // useEditorState keeps toolbar active states synced with storedMarks & selection.
  const state =
    useEditorState({
      editor,
      selector: ({ editor: current }) => {
        if (!current) return DEFAULT_TOOLBAR_STATE;
        return {
          canUndo: current.can().undo(),
          canRedo: current.can().redo(),
          isParagraph: current.isActive('paragraph'),
          isH1: current.isActive('heading', { level: 1 }),
          isH2: current.isActive('heading', { level: 2 }),
          isH3: current.isActive('heading', { level: 3 }),
          isBold: current.isActive('bold'),
          isItalic: current.isActive('italic'),
          isUnderline: current.isActive('underline'),
          isBulletList: current.isActive('bulletList'),
          isOrderedList: current.isActive('orderedList'),
        };
      },
    }) || DEFAULT_TOOLBAR_STATE;

  if (!editor) return null;

  return (
    <div
      role="toolbar"
      aria-label="Formatting toolbar"
      className="no-print flex flex-wrap items-center gap-0.5 border-b border-line bg-paper px-3 py-2"
    >
      <ToolbarButton
        label="Undo"
        disabled={disabled || !state.canUndo}
        onClick={() => editor.chain().focus().undo().run()}
      >
        <Undo2 className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Redo"
        disabled={disabled || !state.canRedo}
        onClick={() => editor.chain().focus().redo().run()}
      >
        <Redo2 className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>

      <Divider />

      <ToolbarButton
        label="Normal text"
        active={state.isParagraph}
        disabled={disabled}
        onClick={() => editor.chain().focus().setParagraph().run()}
      >
        <Pilcrow className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Heading 1"
        active={state.isH1}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
      >
        <Heading1 className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Heading 2"
        active={state.isH2}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Heading 3"
        active={state.isH3}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
      >
        <Heading3 className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>

      <Divider />

      <ToolbarButton
        label="Bold"
        active={state.isBold}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        active={state.isItalic}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Underline"
        active={state.isUnderline}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <Underline className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>

      <Divider />

      <ToolbarButton
        label="Bullet list"
        active={state.isBulletList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Numbered list"
        active={state.isOrderedList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>

      <Divider />

      <ToolbarButton
        label="Clear formatting"
        disabled={disabled}
        onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
      >
        <RemoveFormatting className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
    </div>
  );
}
