import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileText, Printer } from 'lucide-react';

export default function ExportMenu({
  disabled = false,
  onExportPdf,
  onExportMarkdown,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function handleSelect(action) {
    setOpen(false);
    action?.();
  }

  return (
    <div ref={containerRef} className="relative no-print">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-brand/40 hover:bg-brand-soft/40 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Export
        <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Export options"
          className="absolute right-0 z-20 mt-1.5 w-56 rounded-xl border border-line bg-paper p-1.5 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(onExportPdf)}
            className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition hover:bg-canvas focus:bg-canvas focus:outline-none"
          >
            <Printer
              className="mt-0.5 h-4 w-4 shrink-0 text-brand"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-medium text-ink">Export as PDF</p>
              <p className="text-[11px] text-muted">
                Opens print dialog · Save as PDF
              </p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(onExportMarkdown)}
            className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition hover:bg-canvas focus:bg-canvas focus:outline-none"
          >
            <FileText
              className="mt-0.5 h-4 w-4 shrink-0 text-clay"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-medium text-ink">Export as Markdown</p>
              <p className="text-[11px] text-muted">Downloads a .md file</p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}

