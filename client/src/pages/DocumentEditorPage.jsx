import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Loader2, Save, Share2, Users } from 'lucide-react';
import AppHeader from '../components/AppHeader.jsx';
import ExportMenu from '../components/editor/ExportMenu.jsx';
import RichTextEditor from '../components/editor/RichTextEditor.jsx';
import SaveStatusIndicator from '../components/editor/SaveStatusIndicator.jsx';
import ShareDialog from '../components/editor/ShareDialog.jsx';
import { useDocumentAutosave } from '../hooks/useDocumentAutosave.js';
import { getDocument } from '../services/documentsApi.js';
import {
  downloadMarkdownFile,
  exportDocumentAsPdf,
} from '../utils/exportDocument.js';

const MAX_TITLE_LENGTH = 150;

export default function DocumentEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [doc, setDoc] = useState(null);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const getContentRef = useRef(null);

  const handleSaved = useCallback((updated) => {
    setDoc((prev) =>
      prev && prev.id === updated.id ? { ...prev, ...updated } : prev
    );
  }, []);

  const autosave = useDocumentAutosave({
    docId: id,
    canEdit: Boolean(doc?.canEdit),
    debounceMs: 800,
    onSaved: handleSaved,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setDoc(null);
    setTitle('');
    setShareOpen(false);

    getDocument(id)
      .then((loaded) => {
        if (!active) return;
        setDoc(loaded);
        setTitle(loaded.title);
        autosave.hydrate(loaded);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load this document.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, autosave.hydrate]);

  function handleTitleChange(event) {
    const nextTitle = event.target.value;
    setTitle(nextTitle);
    autosave.scheduleTitleChange(nextTitle);
  }

  function handleTitleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
    }
  }

  async function handleBackClick(event) {
    event.preventDefault();
    if (autosave.hasUnsavedChanges && doc?.canEdit && !autosave.accessRevoked) {
      await autosave.saveNow();
    }
    navigate('/');
  }

  function handleExportMarkdown() {
    if (!doc || autosave.accessRevoked) return;
    const latestContent = getContentRef.current
      ? getContentRef.current()
      : doc.content;
    downloadMarkdownFile(latestContent, title || doc.title);
  }

  function handleExportPdf() {
    if (!doc || autosave.accessRevoked) return;
    exportDocumentAsPdf(title || doc.title);
  }

  return (
    <div className="min-h-screen bg-canvas print-container">
      <AppHeader />

      <main className="print-container mx-auto max-w-4xl px-4 py-4 sm:px-6">
        <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBackClick}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to dashboard
          </button>

          {doc && (
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <SaveStatusIndicator
                status={autosave.status}
                error={autosave.error}
                lastSavedAt={autosave.lastSavedAt}
                canEdit={Boolean(doc.canEdit)}
                accessRevoked={autosave.accessRevoked}
                onSaveNow={autosave.saveNow}
              />

              {doc.canEdit && (
                <button
                  type="button"
                  disabled={
                    autosave.accessRevoked ||
                    autosave.status === 'saving' ||
                    !autosave.hasUnsavedChanges
                  }
                  onClick={autosave.saveNow}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-brand/40 hover:bg-brand-soft/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {autosave.status === 'saving' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {autosave.status === 'saving' ? 'Saving...' : 'Save'}
                </button>
              )}

              <ExportMenu
                disabled={autosave.accessRevoked}
                onExportPdf={handleExportPdf}
                onExportMarkdown={handleExportMarkdown}
              />

              {doc.isOwner ? (
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-brand-hover"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Share
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-clay-soft px-2.5 py-1 text-xs font-medium text-clay">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Shared with you
                </span>
              )}
            </div>
          )}
        </div>

        {autosave.accessRevoked && (
          <div
            role="alert"
            className="no-print mb-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">Access revoked</p>
              <p className="text-xs text-rose-700">
                You no longer have permission to save changes to this document. Your unsaved edits remain visible in this tab so you can copy them before leaving.
              </p>
            </div>
          </div>
        )}

        {loading && (
          <div className="rounded-xl border border-line bg-paper p-6 shadow-sm">
            <div className="h-7 w-1/2 animate-pulse rounded bg-canvas" />
            <div className="mt-4 h-64 animate-pulse rounded bg-canvas/60" />
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-paper p-8 text-center shadow-sm"
          >
            <h1 className="text-base font-semibold text-ink">
              Document unavailable
            </h1>
            <p className="mt-2 text-sm text-rose-700">{error}</p>
            <Link
              to="/"
              className="mt-5 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-paper transition hover:bg-brand-hover"
            >
              Return to dashboard
            </Link>
          </div>
        )}

        {!loading && !error && doc && (
          <div className="print-document overflow-hidden rounded-xl border border-line bg-paper shadow-sm">
            <div className="print-title-row border-b border-line/70 px-6 py-3 sm:px-10">
              <label htmlFor="document-title" className="sr-only">
                Document title
              </label>
              <input
                id="document-title"
                type="text"
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                readOnly={!doc.canEdit}
                onChange={handleTitleChange}
                onBlur={() => {
                  if (
                    autosave.hasUnsavedChanges &&
                    doc.canEdit &&
                    !autosave.accessRevoked
                  ) {
                    autosave.saveNow();
                  }
                }}
                onKeyDown={handleTitleKeyDown}
                className="print-title-input w-full border-none bg-transparent text-xl font-semibold tracking-tight text-ink outline-none placeholder:text-muted/60 sm:text-2xl"
                placeholder="Untitled Document"
              />
              <h1 className="print-title-text hidden">
                {title || 'Untitled Document'}
              </h1>
            </div>

            <RichTextEditor
              key={doc.id}
              content={doc.content}
              editable={Boolean(doc.canEdit)}
              onContentChange={autosave.scheduleContentChange}
              getContentRef={getContentRef}
            />
          </div>
        )}
      </main>

      <ShareDialog
        open={shareOpen}
        documentId={doc?.id}
        documentTitle={title}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}
