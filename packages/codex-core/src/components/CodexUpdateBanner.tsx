import { CloudDownload, RefreshCw, X } from 'lucide-react';

interface CodexUpdateBannerProps {
  visible: boolean;
  entryCount?: number;
  syncing?: boolean;
  inline?: boolean;
  onSync: () => void;
  onDismiss: () => void;
}

export function CodexUpdateBanner({
  visible,
  entryCount,
  syncing = false,
  inline = false,
  onSync,
  onDismiss,
}: CodexUpdateBannerProps) {
  if (!visible) {
    return null;
  }

  const card = (
    <div
      className="flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 shadow-2xl"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--accent-gold)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--accent-gold)',
            color: 'var(--accent-primary)',
          }}
        >
          <CloudDownload className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            Codex update ready
          </p>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {entryCount
              ? `${entryCount.toLocaleString()} entries ready to sync.`
              : 'A newer tales.json is available.'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={syncing}
          onClick={onSync}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Syncing…' : 'Sync'}</span>
        </button>
        <button
          type="button"
          disabled={syncing}
          onClick={onDismiss}
          aria-label="Dismiss codex update notification"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-opacity hover:opacity-80 disabled:opacity-50"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  if (inline) {
    return (
      <div role="status" aria-live="polite">
        {card}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md"
    >
      {card}
    </div>
  );
}
