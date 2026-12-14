import { RefreshCw, X } from 'lucide-react';

interface UpdateBannerProps {
  visible: boolean;
  inline?: boolean;
  onApplyUpdate: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({
  visible,
  inline = false,
  onApplyUpdate,
  onDismiss,
}: UpdateBannerProps) {
  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        inline
          ? undefined
          : 'fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md'
      }
    >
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
            <RefreshCw className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              App update ready
            </p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Refresh to load the latest version.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onApplyUpdate}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss update notification"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-opacity hover:opacity-80"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
