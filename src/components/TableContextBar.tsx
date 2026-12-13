import { Compass, RotateCcw } from 'lucide-react';
import type { TableContext } from '../lib/formulaEval';

interface TableContextBarProps {
  value: TableContext;
  onChange: (next: TableContext) => void;
}

const AGES = [1, 2, 3] as const;
const LOCATIONS = [1, 2, 3, 4, 5, 6] as const;

export function TableContextBar({ value, onChange }: TableContextBarProps) {
  const hasAny = value.currentAge !== null || value.locationNumber !== null;

  const toggleAge = (age: number) => {
    onChange({
      ...value,
      currentAge: value.currentAge === age ? null : age,
    });
  };

  const toggleLocation = (loc: number) => {
    onChange({
      ...value,
      locationNumber: value.locationNumber === loc ? null : loc,
    });
  };

  return (
    <div
      className="border-b px-3 py-2 sm:px-5"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span
            className="inline-flex items-center gap-1 font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Compass className="h-3.5 w-3.5" style={{ color: 'var(--accent-crimson)' }} />
            <span>Age</span>
          </span>
          <div className="flex items-center gap-1" role="group" aria-label="Current Age">
            {AGES.map((age) => {
              const active = value.currentAge === age;
              return (
                <button
                  key={age}
                  type="button"
                  onClick={() => toggleAge(age)}
                  aria-pressed={active}
                  className="h-7 min-w-7 rounded-md border px-2 font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-crimson)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent-crimson)' : 'var(--border-subtle)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {age}
                </button>
              );
            })}
          </div>

          <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Loc #
          </span>
          <div className="flex items-center gap-1" role="group" aria-label="Location Number">
            {LOCATIONS.map((loc) => {
              const active = value.locationNumber === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => toggleLocation(loc)}
                  aria-pressed={active}
                  className="h-7 min-w-7 rounded-md border px-2 font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-crimson)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent-crimson)' : 'var(--border-subtle)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {loc}
                </button>
              );
            })}
          </div>
        </div>

        {hasAny && (
          <button
            type="button"
            onClick={() => onChange({ locationNumber: null, currentAge: null })}
            className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-opacity hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
}
