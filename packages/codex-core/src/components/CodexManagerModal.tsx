import {
  CheckCircle2,
  CloudDownload,
  Database,
  Eye,
  EyeOff,
  FileUp,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useCodexConfig } from '../context/CodexConfigContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import type { CodexSyncState } from '../hooks/useCodexSync';
import {
  clearImportedCodex,
  MAX_CODEX_FILE_BYTES,
  saveImportedCodex,
  validateTalesDataset,
} from '../lib/codexStorage';
import type { CodexOrigin } from '../lib/talesLoader';
import type { TalesDataset } from '../types/tale';

interface CodexManagerModalProps {
  open: boolean;
  dataset: TalesDataset;
  origin: CodexOrigin;
  codexSync: CodexSyncState;
  onImported: (dataset: TalesDataset) => void;
  onCleared: () => void;
  onClose: () => void;
}

const ORIGIN_LABELS: Record<CodexOrigin, string> = {
  indexeddb: 'Stored on This Device (IndexedDB)',
  'local-file': 'Local Dev File (/tales.json)',
  sample: 'Built-in Sample Codex',
};

export function CodexManagerModal({
  open,
  dataset,
  origin,
  codexSync,
  onImported,
  onCleared,
  onClose,
}: CodexManagerModalProps) {
  const { gameId, allowMissingGameId, dbName, defaultDatasetTitle } = useCodexConfig();
  useModalBehavior(open, onClose);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const isSyncBusy =
    codexSync.status === 'checking' || codexSync.status === 'syncing';
  const isBusy = busy || isSyncBusy;

  const processFile = async (file: File) => {
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (file.size > MAX_CODEX_FILE_BYTES) {
        throw new Error('File is too large (max 25 MB).');
      }
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const storageOpts = {
        dbName,
        defaultTitle: defaultDatasetTitle,
        expectedGameId: gameId,
        allowMissingGameId,
      };
      const validated = validateTalesDataset(parsed, storageOpts);
      await saveImportedCodex(validated, storageOpts);
      codexSync.clearLocalSha256();
      onImported(validated);
      setSuccessMsg(
        `Imported ${validated.meta.entryCount.toLocaleString()} entries into local browser storage.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not import codex JSON file.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConnectAndSync = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const ok = await codexSync.syncNow(keyInput);
    if (ok) {
      setKeyInput('');
      setShowKey(false);
      setSuccessMsg('Connected and synced codex into local browser storage.');
    }
  };

  const handleManualSync = async () => {
    setError(null);
    setSuccessMsg(null);
    const ok = await codexSync.syncNow();
    if (ok) {
      setSuccessMsg('Synced latest codex into local browser storage.');
    }
  };

  const handleCheck = async () => {
    setError(null);
    setSuccessMsg(null);
    await codexSync.checkForCodexUpdate();
  };

  const handleDisconnect = () => {
    setError(null);
    setSuccessMsg(null);
    codexSync.disconnectSync();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await clearImportedCodex({ dbName });
      codexSync.clearLocalSha256();
      onCleared();
      setSuccessMsg('Removed imported codex from this device.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear stored codex.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Codex Manager"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <h2
              className="font-display text-base font-bold tracking-wide"
              style={{ color: 'var(--accent-primary)' }}
            >
              Book of Tales Codex
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close codex manager"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active codex summary */}
        <div
          className="mt-4 space-y-1.5 rounded-xl border p-3.5 text-sm"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Active Source
            </span>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              {ORIGIN_LABELS[origin]}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Loaded Entries
            </span>
            <span
              className="font-display text-xs font-bold"
              style={{ color: 'var(--accent-primary)' }}
            >
              {dataset.meta.entryCount.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Domain Sync (Private R2) */}
        <section
          className="mt-4 space-y-3 rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: codexSync.updateAvailable
              ? 'var(--accent-gold)'
              : 'var(--border-subtle)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <CloudDownload
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--accent-primary)' }}
                />
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Domain Sync (Private R2)
                </p>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {codexSync.syncKey
                  ? codexSync.status === 'syncing'
                    ? 'Downloading & saving codex…'
                    : codexSync.status === 'checking'
                      ? 'Checking domain for updates…'
                      : codexSync.updateAvailable
                        ? `Update ready${codexSync.remoteMeta ? ` · ${codexSync.remoteMeta.entryCount.toLocaleString()} entries (${codexSync.remoteMeta.sha256.slice(0, 8)})` : ''}`
                        : codexSync.status === 'up-to-date'
                          ? `Up to date${codexSync.localSha256 ? ` · ${codexSync.localSha256.slice(0, 8)}` : ''}`
                          : codexSync.status === 'unauthorized'
                            ? 'Invalid sync passphrase.'
                            : codexSync.status === 'not-found'
                              ? 'No uploaded codex found yet.'
                              : codexSync.status === 'unconfigured'
                                ? 'Domain sync API unavailable on this host.'
                                : `Connected${codexSync.localSha256 ? ` · ${codexSync.localSha256.slice(0, 8)}` : ''}`
                  : 'Sync updates directly from your domain instead of re-importing files.'}
              </p>
            </div>
          </div>

          {codexSync.syncKey ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleCheck()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${codexSync.status === 'checking' ? 'animate-spin' : ''}`}
                />
                <span>Check</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleManualSync()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: codexSync.updateAvailable
                    ? 'var(--accent-primary)'
                    : 'var(--bg-surface)',
                  borderColor: codexSync.updateAvailable
                    ? 'var(--accent-primary)'
                    : 'var(--accent-gold)',
                  color: codexSync.updateAvailable ? '#ffffff' : 'var(--accent-primary)',
                }}
              >
                <CloudDownload className="h-3.5 w-3.5" />
                <span>{codexSync.status === 'syncing' ? 'Syncing…' : 'Sync Now'}</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleDisconnect}
                className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleConnectAndSync(e)} className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="relative min-w-0 flex-1">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="Enter sync passphrase"
                    autoComplete="current-password"
                    disabled={isBusy}
                    className="min-h-10 w-full rounded-xl border py-2 pr-9 pl-8 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'Hide passphrase' : 'Show passphrase'}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 opacity-75 hover:opacity-100"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={isBusy || !keyInput.trim()}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <CloudDownload className="h-3.5 w-3.5" />
                  <span>{codexSync.status === 'syncing' ? 'Syncing…' : 'Connect & Sync'}</span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Dropzone & file picker */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className="mt-4 rounded-xl border-2 border-dashed p-5 text-center transition-colors"
          style={{
            backgroundColor: dragging ? 'var(--accent-gold-soft)' : 'var(--bg-page)',
            borderColor: dragging ? 'var(--accent-gold)' : 'var(--border-strong)',
          }}
        >
          <FileUp
            className="mx-auto h-7 w-7"
            style={{ color: 'var(--accent-primary)' }}
          />
          <p className="mt-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Import your local <code>tales.json</code>
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Select or drop your personal OCR-extracted file to unlock all entries offline.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white transition-opacity disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <FileUp className="h-4 w-4" />
            <span>{busy ? 'Importing...' : 'Choose tales.json'}</span>
          </button>
        </div>

        {(error || codexSync.errorMessage) && (
          <div
            className="mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--accent-primary)',
              color: 'var(--danger-text)',
            }}
          >
            {error ?? codexSync.errorMessage}
          </div>
        )}

        {successMsg && (
          <div
            className="mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--text-primary)',
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Privacy note */}
        <div
          className="mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ color: 'var(--accent-gold)' }}
          />
          <span>
            Your <code>tales.json</code> stays strictly on this device in browser{' '}
            <strong>IndexedDB</strong> and is never uploaded to any server.
          </span>
        </div>

        {origin === 'indexeddb' && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleClear()}
            className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--danger-text)',
            }}
          >
            <Trash2 className="h-4 w-4" />
            <span>Remove Imported Codex from Device</span>
          </button>
        )}
      </div>
    </div>
  );
}
