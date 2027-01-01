import { useEffect, useState } from 'react';
import { Loader2, Trash2, UserPlus, X } from 'lucide-react';
import {
  listDocumentShares,
  revokeDocumentShare,
  shareDocument,
} from '../../services/documentsApi.js';

export default function ShareDialog({ open, documentId, documentTitle, onClose }) {
  const [owner, setOwner] = useState(null);
  const [sharedWith, setSharedWith] = useState([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!open || !documentId) return;

    let active = true;
    setLoading(true);
    setError('');
    setSuccess('');
    setEmail('');

    listDocumentShares(documentId)
      .then((data) => {
        if (!active) return;
        setOwner(data.owner || null);
        setSharedWith(Array.isArray(data.sharedWith) ? data.sharedWith : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Could not load sharing settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, documentId]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleShareSubmit(event) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Please enter an email address.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const result = await shareDocument(documentId, trimmed);
      setOwner(result.owner || owner);
      setSharedWith(Array.isArray(result.sharedWith) ? result.sharedWith : []);
      setEmail('');
      setSuccess(
        `Shared with ${result.addedUser?.name || trimmed}.`
      );
    } catch (err) {
      setError(err.message || 'Could not share document.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(user) {
    setRevokingId(user.id);
    setError('');
    setSuccess('');
    try {
      const result = await revokeDocumentShare(documentId, user.id);
      setOwner(result.owner || owner);
      setSharedWith(Array.isArray(result.sharedWith) ? result.sharedWith : []);
      setSuccess(`Removed access for ${user.name || user.email}.`);
    } catch (err) {
      setError(err.message || 'Could not revoke access.');
    } finally {
      setRevokingId('');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-line bg-paper p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="share-dialog-title"
              className="text-base font-semibold text-ink"
            >
              Share document
            </h2>
            {documentTitle && (
              <p className="mt-0.5 truncate text-xs text-muted">
                {documentTitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sharing dialog"
            className="rounded-lg p-1 text-muted transition hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleShareSubmit} className="mt-4 flex gap-2">
          <label htmlFor="share-email" className="sr-only">
            Collaborator email
          </label>
          <input
            id="share-email"
            type="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter user email (e.g. mino@demo.com)"
            disabled={submitting}
            className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-canvas"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-paper transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            )}
            Share
          </button>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
          >
            {success}
          </p>
        )}

        <div className="mt-5 border-t border-line/70 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            People with access
          </h3>

          {loading ? (
            <div className="mt-3 flex items-center gap-2 text-xs text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Loading access list...
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {owner && (
                <li className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {owner.name}
                    </p>
                    <p className="truncate text-xs text-muted">{owner.email}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">
                    Owner
                  </span>
                </li>
              )}

              {sharedWith.length === 0 ? (
                <li className="px-1 py-1 text-xs text-muted">
                  Only you currently have access to this document.
                </li>
              ) : (
                sharedWith.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-line/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {member.name}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {member.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={revokingId === member.id}
                      onClick={() => handleRevoke(member)}
                      aria-label={`Remove access for ${member.name || member.email}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      {revokingId === member.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Remove access
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

