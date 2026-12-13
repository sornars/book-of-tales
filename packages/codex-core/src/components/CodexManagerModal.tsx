import { CheckCircle2, Database, FileUp, ShieldCheck, Trash2, X } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useCodexConfig } from '../context/CodexConfigContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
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
  onImported,
  onCleared,
  onClose,
}: CodexManagerModalProps) {
  const { gameId, allowMissingGameId, dbName, defaultDatasetTitle } = useCodexConfig();
  useModalBehavior(open, onClose);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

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
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white transition-opacity disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <FileUp className="h-4 w-4" />
            <span>{busy ? 'Importing...' : 'Choose tales.json'}</span>
          </button>
        </div>

        {error && (
          <div
            className="mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--accent-primary)',
              color: 'var(--danger-text)',
            }}
          >
            {error}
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
            disabled={busy}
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
