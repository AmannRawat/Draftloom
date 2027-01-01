import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { formatModifiedDate } from '../utils/formatDate.js';

export default function DocumentCard({ document, onRename, onDelete }) {
  return (
    <article className="group flex flex-col justify-between rounded-xl border border-line bg-paper p-4 transition hover:border-brand/40 hover:shadow-sm">
      <Link to={`/documents/${document.id}`} className="block min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText
              className="h-4 w-4 shrink-0 text-clay"
              aria-hidden="true"
            />
            <h3 className="truncate text-sm font-semibold text-ink group-hover:text-brand">
              {document.title}
            </h3>
          </div>
          {!document.isOwner && (
            <span className="shrink-0 rounded-full bg-clay-soft px-2 py-0.5 text-[11px] font-medium text-clay">
              Shared
            </span>
          )}
        </div>
        <p className="mt-2 text-xs text-muted">
          Modified {formatModifiedDate(document.updatedAt)}
        </p>
        {!document.isOwner && document.owner?.name && (
          <p className="mt-0.5 text-xs text-muted/85">
            Owner: {document.owner.name}
          </p>
        )}
      </Link>

      <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3">
        <Link
          to={`/documents/${document.id}`}
          className="text-xs font-semibold text-brand transition hover:text-brand-hover"
        >
          Open
        </Link>

        <div className="flex items-center gap-3">
          {document.canEdit && (
            <button
              type="button"
              onClick={() => onRename(document)}
              className="text-xs font-medium text-muted transition hover:text-ink"
            >
              Rename
            </button>
          )}
          {document.canDelete && (
            <button
              type="button"
              onClick={() => onDelete(document)}
              className="text-xs font-medium text-rose-700 transition hover:text-rose-800"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
