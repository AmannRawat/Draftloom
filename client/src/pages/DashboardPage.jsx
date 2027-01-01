import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DocumentCard from '../components/DocumentCard.jsx';
import ImportDocumentDialog from '../components/ImportDocumentDialog.jsx';
import RenameDialog from '../components/RenameDialog.jsx';
import { useDocuments } from '../hooks/useDocuments.js';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { owned, shared, loading, error, refresh, create, rename, remove } =
    useDocuments();

  const [creating, setCreating] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function handleCreate() {
    setActionError('');
    setCreating(true);
    try {
      const doc = await create('Untitled Document');
      navigate(`/documents/${doc.id}`);
    } catch (err) {
      setActionError(err.message || 'Could not create document.');
    } finally {
      setCreating(false);
    }
  }

  async function handleRenameSubmit(nextTitle) {
    if (!renameTarget) return;
    setActionError('');
    setRenaming(true);
    try {
      await rename(renameTarget.id, nextTitle);
      setRenameTarget(null);
    } catch (err) {
      setActionError(err.message || 'Could not rename document.');
    } finally {
      setRenaming(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setActionError('');
    setDeleting(true);
    try {
      await remove(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err.message || 'Could not delete document.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Documents
            </h1>
            <p className="mt-1 text-sm text-muted">
              Create, import, and share ideas with your team.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center justify-center rounded-lg border border-line bg-paper px-4 py-2.5 text-sm font-medium text-ink transition hover:border-brand/40 hover:bg-brand-soft/40"
            >
              Import document
            </button>
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-paper transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? 'Creating...' : '+ New Document'}
            </button>
          </div>
        </div>

        {(error || actionError) && (
          <div
            role="alert"
            className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <span>{actionError || error}</span>
            {error && (
              <button
                type="button"
                onClick={refresh}
                className="shrink-0 font-medium underline hover:text-rose-900"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-xl border border-line bg-paper p-4"
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Owned by me
                </h2>
                <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-line">
                  {owned.length}
                </span>
              </div>

              {owned.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-paper px-6 py-10 text-center">
                  <p className="text-sm font-medium text-ink">
                    No documents yet
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Click &ldquo;New Document&rdquo; or &ldquo;Import document&rdquo; to get started.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {owned.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      onRename={setRenameTarget}
                      onDelete={setDeleteTarget}
                    />
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Shared with me
                </h2>
                <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-line">
                  {shared.length}
                </span>
              </div>

              {shared.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-paper px-6 py-8 text-center">
                  <p className="text-sm text-muted">
                    Documents shared with you will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {shared.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      onRename={setRenameTarget}
                      onDelete={setDeleteTarget}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <RenameDialog
        document={renameTarget}
        busy={renaming}
        onSubmit={handleRenameSubmit}
        onCancel={() => setRenameTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete document?"
        description={`"${deleteTarget?.title || ''}" will be permanently removed. This action cannot be undone.`}
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />

      <ImportDocumentDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(doc) => {
          setImportOpen(false);
          navigate(`/documents/${doc.id}`);
        }}
      />
    </div>
  );
}
