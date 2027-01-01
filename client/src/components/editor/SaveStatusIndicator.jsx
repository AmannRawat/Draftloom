import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { formatModifiedDate } from '../../utils/formatDate.js';

export default function SaveStatusIndicator({
  status,
  error,
  lastSavedAt,
  canEdit,
  accessRevoked = false,
  onSaveNow,
}) {
  if (!canEdit) {
    return (
      <span className="text-xs font-medium text-slate-500">Read-only</span>
    );
  }

  return (
    <div className="flex items-center gap-2.5 text-xs">
      {status === 'saving' && (
        <span className="inline-flex items-center gap-1.5 text-brand">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Saving...
        </span>
      )}

      {status === 'unsaved' && (
        <span className="inline-flex items-center gap-1.5 text-clay">
          <span className="h-2 w-2 rounded-full bg-clay" aria-hidden="true" />
          Unsaved changes
        </span>
      )}

      {status === 'saved' && (
        <span className="inline-flex items-center gap-1.5 text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Saved{lastSavedAt ? ` · ${formatModifiedDate(lastSavedAt)}` : ''}
          </span>
        </span>
      )}

      {status === 'error' && (
        <span
          className="inline-flex items-center gap-1.5 text-rose-700"
          title={error || 'Save failed'}
        >
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{error ? `Error: ${error}` : 'Save failed'}</span>
        </span>
      )}

      {!accessRevoked && (status === 'unsaved' || status === 'error') && (
        <button
          type="button"
          onClick={onSaveNow}
          className="inline-flex items-center gap-1 rounded-md border border-line bg-paper px-2.5 py-1 font-medium text-ink transition hover:bg-canvas"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          {status === 'error' ? 'Retry' : 'Save'}
        </button>
      )}
    </div>
  );
}

