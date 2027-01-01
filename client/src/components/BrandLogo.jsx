import { Feather } from 'lucide-react';

export default function BrandLogo({ size = 'md', showTagline = false }) {
  const iconBox = size === 'lg' ? 'h-10 w-10 rounded-xl' : 'h-8 w-8 rounded-lg';
  const iconSize = size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
  const wordmark =
    size === 'lg'
      ? 'text-2xl font-semibold tracking-tight text-ink'
      : 'text-lg font-semibold tracking-tight text-ink';

  return (
    <div className="inline-flex items-center gap-2.5">
      <span
        className={`flex ${iconBox} items-center justify-center bg-brand text-canvas shadow-xs`}
        aria-hidden="true"
      >
        <Feather className={iconSize} strokeWidth={2} />
      </span>
      <div className="flex flex-col">
        <span className={`${wordmark} leading-tight`}>Draftloom</span>
        {showTagline && (
          <span className="text-xs text-muted">A workspace for shared ideas.</span>
        )}
      </div>
    </div>
  );
}

