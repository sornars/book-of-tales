import { CornerDownLeft, Delete, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { appendDigit, backspaceDigit, shouldAutoJump } from '../lib/numpad';
import { getTaleEntry } from '../lib/talesLoader';
import type { TalesDataset } from '../types/tale';

interface NumpadModalProps {
  open: boolean;
  dataset: TalesDataset;
  availableIds: Set<string>;
  onJump: (id: string) => void;
  onClose: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function NumpadModal({
  open,
  dataset,
  availableIds,
  onJump,
  onClose,
}: NumpadModalProps) {
  const [digits, setDigits] = useState('');
  const [autoJump, setAutoJump] = useLocalStorage<boolean>('fk-numpad-autojump', true);

  useEffect(() => {
    if (!open) {
      setDigits('');
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        setDigits((prev) => backspaceDigit(prev));
        return;
      }
      if (e.key === 'Enter' && digits.length > 0) {
        e.preventDefault();
        handleSubmit(digits);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const handleSubmit = (target: string) => {
    if (!target) return;
    onJump(target);
    setDigits('');
    onClose();
  };

  const handleDigit = (digit: string) => {
    const next = appendDigit(digits, digit, 4);
    setDigits(next);
    if (shouldAutoJump(next, autoJump, availableIds)) {
      onJump(next);
      setDigits('');
      onClose();
    }
  };

  const matchedEntry = digits.length > 0 ? getTaleEntry(dataset, digits) : undefined;
  const slots = [0, 1, 2, 3].map((idx) => digits[idx] ?? '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Entry number keypad"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-t-2xl border p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            className="font-display text-base font-bold tracking-wide"
            style={{ color: 'var(--accent-crimson)' }}
          >
            Jump to Entry
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keypad"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4-digit slot display */}
        <div
          className="mt-3 rounded-xl border px-4 py-3 text-center"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: matchedEntry ? 'var(--accent-gold)' : 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-center gap-2.5" aria-live="polite">
            {slots.map((ch, idx) => (
              <span
                key={idx}
                className="font-display inline-flex h-11 w-10 items-center justify-center rounded-lg border text-2xl font-extrabold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: ch ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  color: ch ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {ch || '·'}
              </span>
            ))}
          </div>

          <p className="mt-2 min-h-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {matchedEntry ? (
              <>
                <span className="font-semibold" style={{ color: 'var(--accent-crimson)' }}>
                  Found
                </span>{' '}
                · Book p. {matchedEntry.page}
                {matchedEntry.title ? ` · ${matchedEntry.title}` : ''}
              </>
            ) : digits.length === 4 ? (
              <span style={{ color: 'var(--text-muted)' }}>
                Not found in loaded codex
              </span>
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>
                Tap 4 digits (e.g. 1035)
              </span>
            )}
          </p>
        </div>

        {/* 3x4 Touch Keypad */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {KEYPAD_DIGITS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="font-display flex min-h-14 items-center justify-center rounded-xl border text-xl font-bold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {d}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setDigits('')}
            aria-label="Clear digits"
            className="flex min-h-14 items-center justify-center gap-1 rounded-xl border text-xs font-semibold uppercase tracking-wide transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="font-display flex min-h-14 items-center justify-center rounded-xl border text-xl font-bold transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            0
          </button>

          <button
            type="button"
            onClick={() => setDigits((prev) => backspaceDigit(prev))}
            aria-label="Backspace"
            className="flex min-h-14 items-center justify-center rounded-xl border transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={digits.length === 0}
          onClick={() => handleSubmit(digits)}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
          style={{ backgroundColor: 'var(--accent-crimson)' }}
        >
          <CornerDownLeft className="h-4 w-4" />
          <span>{digits ? `Jump to #${digits}` : 'Enter Entry Number'}</span>
        </button>

        {/* Quick jumps + Auto-jump toggle */}
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSubmit('1000')}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              1000
            </button>
            <button
              type="button"
              onClick={() => handleSubmit('epilogue')}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              Epilogue
            </button>
          </div>

          <label
            className="flex cursor-pointer items-center gap-2 text-xs font-medium select-none"
            style={{ color: 'var(--text-secondary)' }}
          >
            <input
              type="checkbox"
              checked={autoJump}
              onChange={(e) => setAutoJump(e.target.checked)}
              className="h-4 w-4 accent-[#7c1d26]"
            />
            <span>Auto-jump on 4th digit</span>
          </label>
        </div>
      </div>
    </div>
  );
}
