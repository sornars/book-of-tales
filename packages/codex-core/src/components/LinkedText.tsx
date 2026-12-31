import { useCodexConfig } from '../context/CodexConfigContext';

interface LinkedTextProps {
  text: string;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  interactiveRefs?: boolean;
}

export function LinkedText({
  text,
  availableIds,
  onNavigate,
  interactiveRefs = true,
}: LinkedTextProps) {
  const { tokenizeRefs } = useCodexConfig();
  const segments = tokenizeRefs(text);

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.type === 'highlight') {
          const isSkill = segment.variant === 'skill';
          const isStatus = segment.variant === 'status';
          return (
            <span
              key={`hl-${index}`}
              className="mx-0.5 inline-flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 align-baseline font-sans text-[0.82em] font-bold not-italic leading-none tracking-[0.01em]"
              style={{
                backgroundColor: isSkill
                  ? 'var(--pill-skill-bg, var(--bg-elevated))'
                  : isStatus
                    ? 'var(--pill-status-bg, var(--bg-elevated))'
                    : 'var(--pill-treasure-bg, var(--accent-gold-soft))',
                borderColor: isSkill
                  ? 'var(--pill-skill-border, var(--border-strong))'
                  : isStatus
                    ? 'var(--pill-status-border, var(--border-strong))'
                    : 'var(--pill-treasure-border, var(--accent-gold))',
                color: isSkill
                  ? 'var(--pill-skill-text, var(--text-primary))'
                  : isStatus
                    ? 'var(--pill-status-text, var(--text-primary))'
                    : 'var(--pill-treasure-text, var(--accent-primary))',
              }}
            >
              <span aria-hidden="true" className="self-center text-[0.9em] leading-none">
                {isSkill ? '◆' : isStatus ? '◈' : '✦'}
              </span>
              <span className="self-baseline">{segment.value}</span>
            </span>
          );
        }
        if (segment.type === 'ref' && segment.id) {
          const isAvailable = availableIds.has(segment.id);
          if (!interactiveRefs) {
            return (
              <span
                key={`${segment.id}-${index}`}
                className="mx-0.5 inline-flex items-center justify-center rounded-md border px-2 py-1 align-baseline font-sans text-[max(0.86em,0.75rem)] font-bold not-italic leading-none"
                style={{
                  backgroundColor: isAvailable
                    ? 'var(--ref-link-bg, var(--accent-primary))'
                    : 'var(--bg-elevated)',
                  borderColor: isAvailable ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  color: isAvailable ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {segment.value}
              </span>
            );
          }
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
              className="mx-0.5 inline-flex items-center justify-center rounded-md border px-2 py-1 align-baseline font-sans text-[max(0.86em,0.75rem)] font-bold leading-none transition-opacity hover:opacity-85"
              style={{
                backgroundColor: isAvailable
                  ? 'var(--ref-link-bg, var(--accent-primary))'
                  : 'var(--bg-elevated)',
                borderColor: isAvailable ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: isAvailable ? '#ffffff' : 'var(--text-secondary)',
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
