import { tokenizeWithRefs } from '../lib/talesLoader';

interface LinkedTextProps {
  text: string;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
}

export function LinkedText({ text, availableIds, onNavigate }: LinkedTextProps) {
  const segments = tokenizeWithRefs(text);

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.type === 'ref' && segment.id) {
          const isAvailable = availableIds.has(segment.id);
          return (
            <button
              key={`${segment.id}-${index}`}
              type="button"
              onClick={() => onNavigate(segment.id!)}
              title={
                isAvailable
                  ? `Jump to entry ${segment.id}`
                  : `Jump to entry ${segment.id} (not in current codex)`
              }
              className="mx-0.5 inline-flex items-center rounded-md border px-1.5 py-0.5 font-sans text-[0.82em] font-semibold leading-none transition-opacity hover:opacity-85"
              style={{
                backgroundColor: isAvailable
                  ? 'var(--accent-gold-soft)'
                  : 'var(--bg-elevated)',
                borderColor: isAvailable ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: isAvailable ? 'var(--accent-crimson)' : 'var(--text-secondary)',
              }}
            >
              {segment.value}
            </button>
          );
        }
        return <span key={index}>{segment.value}</span>;
      })}
    </>
  );
}
