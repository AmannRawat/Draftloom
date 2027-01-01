import { useEffect, useRef, useState } from 'react';
import { useEditorState } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';

const TEXT_COLORS = [
  { label: 'Default', value: '#242B27' },
  { label: 'Forest', value: '#204D3B' },
  { label: 'Clay', value: '#C77B52' },
  { label: 'Blue', value: '#1D4ED8' },
  { label: 'Red', value: '#B91C1C' },
  { label: 'Muted', value: '#6B746D' },
];

const HIGHLIGHT_COLORS = [
  { label: 'Yellow', value: '#FEF08A' },
  { label: 'Sage', value: '#E9F0EC' },
  { label: 'Clay tint', value: '#F8EEE8' },
  { label: 'Sky', value: '#BFDBFE' },
  { label: 'Rose', value: '#FECDD3' },
];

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
  isStrike: false,
  isBulletList: false,
  isOrderedList: false,
  textColor: '',
  highlightColor: '',
  alignLeft: true,
  alignCenter: false,
  alignRight: false,
};

export default function EditorToolbar({ editor, disabled = false }) {
  const [openMenu, setOpenMenu] = useState(null); // 'color' | 'highlight' | null
  const toolbarRef = useRef(null);

  useEffect(() => {
    if (!openMenu) return;

    function handleClickOutside(event) {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  // Tiptap v3 does not re-render React on transactions by default;
  // useEditorState keeps toolbar active states synced with storedMarks & selection.
  const state =
    useEditorState({
      editor,
      selector: ({ editor: current }) => {
        if (!current) return DEFAULT_TOOLBAR_STATE;
        const textStyleAttrs = current.getAttributes('textStyle');
        const highlightAttrs = current.getAttributes('highlight');
        const isCenter = current.isActive({ textAlign: 'center' });
        const isRight = current.isActive({ textAlign: 'right' });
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
          isStrike: current.isActive('strike'),
          isBulletList: current.isActive('bulletList'),
          isOrderedList: current.isActive('orderedList'),
          textColor: textStyleAttrs?.color || '',
          highlightColor: highlightAttrs?.color || '',
          alignLeft: !isCenter && !isRight,
          alignCenter: isCenter,
          alignRight: isRight,
        };
      },
    }) || DEFAULT_TOOLBAR_STATE;

  if (!editor) return null;

  return (
    <div
      ref={toolbarRef}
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
      <ToolbarButton
        label="Strikethrough"
        active={state.isStrike}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Strikethrough className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>

      <div className="relative">
        <ToolbarButton
          label="Text color"
          active={openMenu === 'color' || Boolean(state.textColor)}
          disabled={disabled}
          onClick={() => setOpenMenu((prev) => (prev === 'color' ? null : 'color'))}
        >
          <span className="flex flex-col items-center justify-center">
            <Baseline className="h-3.5 w-3.5" aria-hidden="true" />
            <span
              className="mt-0.5 h-0.5 w-3.5 rounded-full"
              style={{ backgroundColor: state.textColor || '#242B27' }}
              aria-hidden="true"
            />
          </span>
        </ToolbarButton>

        {openMenu === 'color' && (
          <div
            role="menu"
            aria-label="Text color palette"
            className="absolute left-0 z-20 mt-1.5 w-40 rounded-xl border border-line bg-paper p-2 shadow-lg"
          >
            <div className="grid grid-cols-6 gap-1.5">
              {TEXT_COLORS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="menuitem"
                  title={item.label}
                  aria-label={`Text color ${item.label}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    editor.chain().focus().setColor(item.value).run();
                    setOpenMenu(null);
                  }}
                  className="h-5 w-5 rounded-full border border-line transition hover:scale-110"
                  style={{ backgroundColor: item.value }}
                />
              ))}
            </div>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                editor.chain().focus().unsetColor().run();
                setOpenMenu(null);
              }}
              className="mt-2 w-full rounded-md border border-line px-2 py-1 text-[11px] font-medium text-muted hover:bg-canvas hover:text-ink"
            >
              Reset color
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <ToolbarButton
          label="Highlight"
          active={openMenu === 'highlight' || Boolean(state.highlightColor)}
          disabled={disabled}
          onClick={() =>
            setOpenMenu((prev) => (prev === 'highlight' ? null : 'highlight'))
          }
        >
          <span className="flex flex-col items-center justify-center">
            <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
            <span
              className="mt-0.5 h-0.5 w-3.5 rounded-full"
              style={{ backgroundColor: state.highlightColor || '#FEF08A' }}
              aria-hidden="true"
            />
          </span>
        </ToolbarButton>

        {openMenu === 'highlight' && (
          <div
            role="menu"
            aria-label="Highlight color palette"
            className="absolute left-0 z-20 mt-1.5 w-40 rounded-xl border border-line bg-paper p-2 shadow-lg"
          >
            <div className="grid grid-cols-5 gap-1.5">
              {HIGHLIGHT_COLORS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="menuitem"
                  title={item.label}
                  aria-label={`Highlight ${item.label}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    editor
                      .chain()
                      .focus()
                      .toggleHighlight({ color: item.value })
                      .run();
                    setOpenMenu(null);
                  }}
                  className="h-5 w-5 rounded-full border border-line transition hover:scale-110"
                  style={{ backgroundColor: item.value }}
                />
              ))}
            </div>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                editor.chain().focus().unsetHighlight().run();
                setOpenMenu(null);
              }}
              className="mt-2 w-full rounded-md border border-line px-2 py-1 text-[11px] font-medium text-muted hover:bg-canvas hover:text-ink"
            >
              Remove highlight
            </button>
          </div>
        )}
      </div>

      <Divider />

      <ToolbarButton
        label="Align left"
        active={state.alignLeft}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
      >
        <AlignLeft className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Align center"
        active={state.alignCenter}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
      >
        <AlignCenter className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label="Align right"
        active={state.alignRight}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
      >
        <AlignRight className="h-4 w-4" aria-hidden="true" />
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
        onClick={() => {
          editor.chain().focus().unsetAllMarks().clearNodes().run();
          setOpenMenu(null);
        }}
      >
        <RemoveFormatting className="h-4 w-4" aria-hidden="true" />
      </ToolbarButton>
    </div>
  );
}
