import { useEffect, useState } from 'react';

const MAX_TITLE_LENGTH = 150;

export default function RenameDialog({
  document,
  busy = false,
  onSubmit,
  onCancel,
}) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (document) {
      setTitle(document.title || '');
      setError('');
    }
  }, [document]);

  if (!document) return null;

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Title cannot be empty.');
      return;
    }
    if (trimmed.length > MAX_TITLE_LENGTH) {
      setError(`Title must be ${MAX_TITLE_LENGTH} characters or fewer.`);
      return;
    }
    setError('');
    onSubmit(trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl border border-line bg-paper p-6 shadow-xl"
      >
        <h2 className="text-base font-semibold text-ink">Rename document</h2>
        <div className="mt-4">
          <label
            htmlFor="rename-title"
            className="block text-sm font-medium text-ink"
          >
            Title
          </label>
          <input
            id="rename-title"
            type="text"
            autoFocus
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
          {error && <p className="mt-1.5 text-xs text-rose-700">{error}</p>}
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-line bg-paper px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-canvas disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-paper transition hover:bg-brand-hover disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}

