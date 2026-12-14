import { Dices, Minus, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  groupParagraphBlocks,
  type GroupedParagraphItem,
} from '../lib/paragraphBlocks';
import { LinkedText } from './LinkedText';
import { RewardPills } from './RewardPills';

interface RichParagraphListProps {
  paragraphs: string[];
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  proseSizeClass: string;
  showComputedRewards?: boolean;
  allowInlineRoll?: boolean;
  enableDropCap?: boolean;
}

type RollGroupData = Extract<GroupedParagraphItem, { kind: 'roll-group' }>;

interface InlineRollResult {
  dice: number[];
  modifier: number;
  total: number;
}

function startsWithLetter(text: string): boolean {
  return /^["'“‘(\[]?[A-Za-z]/.test(text.trim());
}

function rollDie(): number {
  return Math.min(6, Math.max(1, Math.floor(Math.random() * 6) + 1));
}

function RollGroupBlock({
  group,
  availableIds,
  onNavigate,
  proseSizeClass,
  showComputedRewards,
  allowInlineRoll,
}: {
  group: RollGroupData;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  proseSizeClass: string;
  showComputedRewards: boolean;
  allowInlineRoll: boolean;
}) {
  const dieCount = group.prompt?.dieCount ?? 1;
  const hasModifier = Boolean(group.prompt?.hasModifierHint);
  const [modifier, setModifier] = useState(0);
  const [rollResult, setRollResult] = useState<InlineRollResult | null>(null);

  const handleRoll = () => {
    const dice = dieCount === 2 ? [rollDie(), rollDie()] : [rollDie()];
    const sum = dice.reduce((acc, v) => acc + v, 0);
    setRollResult({ dice, modifier: hasModifier ? modifier : 0, total: sum + (hasModifier ? modifier : 0) });
  };

  return (
    <div
      className="space-y-2.5 rounded-xl border p-3 sm:p-3.5"
      style={{
        backgroundColor: 'var(--bg-page)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Prompt & Compact Roll Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Dices
            className="h-4 w-4 shrink-0"
            style={{ color: 'var(--accent-primary)' }}
          />
          <span
            className="font-serif-tale text-sm font-semibold italic sm:text-base"
            style={{ color: 'var(--text-primary)' }}
          >
            {group.prompt ? group.prompt.text : 'Die Roll:'}
          </span>
        </div>

        {allowInlineRoll && (
          <div className="flex flex-wrap items-center gap-1.5 font-sans">
            {hasModifier && (
              <div
                className="inline-flex items-center gap-0.5 rounded-lg border px-1 py-0.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setModifier((m) => Math.max(-4, m - 1))}
                  aria-label="Decrease roll bonus"
                  className="inline-flex h-6 w-6 items-center justify-center rounded hover:opacity-80"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="min-w-6 text-center font-bold">
                  {modifier >= 0 ? `+${modifier}` : modifier}
                </span>
                <button
                  type="button"
                  onClick={() => setModifier((m) => Math.min(8, m + 1))}
                  aria-label="Increase roll bonus"
                  className="inline-flex h-6 w-6 items-center justify-center rounded hover:opacity-80"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleRoll}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold text-white transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-primary)',
                borderColor: 'var(--accent-primary)',
              }}
            >
              <Dices className="h-3.5 w-3.5" />
              <span>Roll {dieCount}d6</span>
            </button>
          </div>
        )}
      </div>

      {allowInlineRoll && rollResult && (
        <div
          className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 font-sans text-xs font-semibold"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--accent-gold)',
            color: 'var(--text-primary)',
          }}
        >
          <span>
            Rolled{' '}
            <strong>
              {rollResult.dice.length === 2
                ? `${rollResult.dice[0]} + ${rollResult.dice[1]}`
                : rollResult.dice[0]}
            </strong>
            {rollResult.modifier !== 0 &&
              ` ${rollResult.modifier > 0 ? `+ ${rollResult.modifier}` : `− ${Math.abs(rollResult.modifier)}`}`}
            {(rollResult.dice.length === 2 || rollResult.modifier !== 0) && (
              <>
                {' '}
                = <strong>{rollResult.total}</strong>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => setRollResult(null)}
            aria-label="Clear die roll"
            className="rounded p-0.5 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Roll Options */}
      <div className="space-y-2">
        {group.options.map((opt, optIdx) => {
          const isMatched =
            allowInlineRoll &&
            rollResult !== null &&
            opt.range !== null &&
            rollResult.total >= opt.range.min &&
            rollResult.total <= opt.range.max;

          return (
            <div
              key={`${opt.badge}-${optIdx}`}
              className="rounded-lg border p-3 transition-colors"
              style={{
                backgroundColor: isMatched
                  ? 'var(--accent-gold-soft)'
                  : 'var(--bg-surface)',
                borderColor: isMatched
                  ? 'var(--accent-gold)'
                  : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className="mt-0.5 inline-flex h-6 min-w-9 shrink-0 items-center justify-center rounded-full border px-2 font-sans text-xs font-bold"
                  style={{
                    backgroundColor: isMatched
                      ? 'var(--accent-primary)'
                      : 'var(--bg-medallion)',
                    color: isMatched ? '#ffffff' : 'var(--text-medallion)',
                    borderColor: isMatched
                      ? 'var(--accent-primary)'
                      : 'var(--border-medallion)',
                  }}
                >
                  {opt.badge}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  {opt.text && (
                    <p
                      className={`font-serif-tale leading-relaxed ${proseSizeClass}`}
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <LinkedText
                        text={opt.text}
                        availableIds={availableIds}
                        onNavigate={onNavigate}
                      />
                    </p>
                  )}
                  <RewardPills
                    rewards={opt.rewards}
                    showComputed={showComputedRewards}
                    availableIds={availableIds}
                    onNavigate={onNavigate}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RichParagraphList({
  paragraphs,
  availableIds,
  onNavigate,
  proseSizeClass,
  showComputedRewards = false,
  allowInlineRoll = false,
  enableDropCap = false,
}: RichParagraphListProps) {
  const items = useMemo(() => groupParagraphBlocks(paragraphs), [paragraphs]);

  return (
    <div className={`font-serif-tale space-y-3 leading-relaxed ${proseSizeClass}`}>
      {items.map((item, idx) => {
        if (item.kind === 'prose') {
          const dropCapClass =
            enableDropCap && idx === 0 && startsWithLetter(item.text)
              ? 'codex-dropcap'
              : undefined;
          return (
            <div key={idx} className="space-y-2">
              <p className={dropCapClass}>
                <LinkedText
                  text={item.text}
                  availableIds={availableIds}
                  onNavigate={onNavigate}
                />
              </p>
              <RewardPills
                rewards={item.rewards}
                showComputed={showComputedRewards}
                availableIds={availableIds}
                onNavigate={onNavigate}
              />
            </div>
          );
        }

        if (item.kind === 'conditional') {
          return (
            <div
              key={idx}
              className="space-y-2 rounded-lg border-l-2 py-2 pr-3 pl-3.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--accent-gold)',
              }}
            >
              <p className="leading-relaxed">
                <span
                  className="mr-1.5 font-sans text-xs font-bold tracking-wide uppercase"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  {item.label}:
                </span>
                <LinkedText
                  text={item.text}
                  availableIds={availableIds}
                  onNavigate={onNavigate}
                />
              </p>
              <RewardPills
                rewards={item.rewards}
                showComputed={showComputedRewards}
                availableIds={availableIds}
                onNavigate={onNavigate}
              />
            </div>
          );
        }

        if (item.kind === 'destiny-group') {
          return (
            <div key={idx} className="space-y-1.5">
              {item.options.map((opt, optIdx) => (
                <div
                  key={`${opt.label}-${optIdx}`}
                  className="flex items-start gap-2.5 rounded-lg border px-3 py-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <span
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-sans text-xs font-extrabold"
                    style={{
                      backgroundColor: 'var(--bg-medallion)',
                      color: 'var(--text-medallion)',
                      borderColor: 'var(--border-medallion)',
                    }}
                    title={opt.label}
                  >
                    {opt.symbol}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="leading-relaxed">
                      <LinkedText
                        text={opt.text}
                        availableIds={availableIds}
                        onNavigate={onNavigate}
                      />
                    </p>
                    <RewardPills
                      rewards={opt.rewards}
                      showComputed={showComputedRewards}
                      availableIds={availableIds}
                      onNavigate={onNavigate}
                    />
                  </div>
                </div>
              ))}
            </div>
          );
        }

        return (
          <RollGroupBlock
            key={idx}
            group={item}
            availableIds={availableIds}
            onNavigate={onNavigate}
            proseSizeClass={proseSizeClass}
            showComputedRewards={showComputedRewards}
            allowInlineRoll={allowInlineRoll}
          />
        );
      })}
    </div>
  );
}
