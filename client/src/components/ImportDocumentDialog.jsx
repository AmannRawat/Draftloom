import { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, Upload, X } from 'lucide-react';
import { importDocument } from '../services/documentsApi.js';

const MAX_FILE_BYTES = 100 * 1024; // 100 KB
const ALLOWED_EXTENSIONS = ['.txt', '.md'];

function validateSelectedFile(file) {
  if (!file) {
    return 'Please select a file to import.';
  }
  const lowerName = (file.name || '').toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExt) {
    return 'Only .txt and .md files are supported.';
  }
  if (file.size === 0) {
    return 'The selected file is empty.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'File exceeds the maximum allowed size of 100 KB.';
  }
  return '';
}

export default function ImportDocumentDialog({ open, onClose, onImported }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedFile(null);
    setDragActive(false);
    setUploading(false);
    setError('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !uploading) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, uploading, onClose]);

  if (!open) return null;

  function applyFile(file) {
    const validationError = validateSelectedFile(file);
    if (validationError) {
      setSelectedFile(null);
      setError(validationError);
      return;
    }
    setError('');
    setSelectedFile(file);
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (file) {
      applyFile(file);
    }
    event.target.value = '';
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragActive(false);
    if (uploading) return;
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      applyFile(file);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (uploading) return;

    const validationError = validateSelectedFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }

    setUploading(true);
    setError('');
    try {
      const created = await importDocument(selectedFile);
      onImported(created);
    } catch (err) {
      setError(err.message || 'Could not import document.');
      setUploading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-dialog-title"
      onClick={() => {
        if (!uploading) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-line bg-paper p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="import-dialog-title"
              className="text-base font-semibold text-ink"
            >
              Import document
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Supported formats: TXT (.txt) and Markdown (.md) · Max 100 KB
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close import dialog"
            className="rounded-lg p-1 text-muted transition hover:bg-canvas hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!uploading) inputRef.current?.click();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
            dragActive
              ? 'border-brand bg-brand-soft/60'
              : 'border-line bg-canvas/60 hover:border-brand/50 hover:bg-canvas'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={handleFileChange}
            className="hidden"
          />
          <Upload className="h-6 w-6 text-clay" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-ink">
            Drop a file here or click to browse
          </p>
          <p className="mt-0.5 text-xs text-muted">.txt or .md up to 100 KB</p>
        </div>

        {selectedFile && (
          <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink">
            <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span className="truncate font-medium">{selectedFile.name}</span>
            <span className="ml-auto shrink-0 text-xs text-muted">
              {(selectedFile.size / 1024).toFixed(1)} KB
            </span>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="rounded-lg border border-line bg-paper px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-canvas disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-paper transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {uploading && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {uploading ? 'Importing...' : 'Import'}
          </button>
        </div>
      </form>
    </div>
  );
}

