import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  Grid3X3,
  Minus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DestinyFaceIcon,
  useModalBehavior,
  type ExtraHeaderToolRenderProps,
} from '@book-of-tales/core';
import { rollDestinyDie, type DestinyDieFace } from './arabianDice';
import { extractAnniversary40 } from '../lib/anniversary40';
import type { EncounterMatrixToolPayload } from '../lib/arabianLookup';
import {
  extractArabianExtras,
  filterMatrixRows,
  getSortedEncounterTables,
  getSortedReactionMatrices,
  matchEncounterToMatrixRow,
  resolveMatrixParagraph,
  rollEncounterTableValue,
  type EncounterTable,
  type ReactionMatrix,
} from '../lib/arabianMatrices';
import { resolveEncounterEntity } from '../lib/replaceOther';
import { findMasterSkillsForMatrixBase } from '../lib/masterSkills';

type ModalTab = 'tables' | 'matrices' | 'rules';
type TableFilter = 'all' | 'encounter' | 'adjective';

interface EncounterOrigin {
  tableId: string;
  roll: number;
  label: string;
  kind: 'encounter' | 'adjective';
}

interface RollSummary {
  dieSides: 6 | 12;
  dieRoll: number;
  modifier: number;
  clampedRoll: number;
}

const DESTINY_FACES: Array<{
  face: DestinyDieFace;
  symbol: '−' | '0' | '+';
  sub: string;
}> = [
  { face: '-', symbol: '−', sub: '−1' },
  { face: '0', symbol: '0', sub: 'Base' },
  { face: '+', symbol: '+', sub: '+1' },
];

function isEncounterMatrixPayload(
  value: unknown,
): value is EncounterMatrixToolPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return candidate.tab === 'tables' || candidate.tab === 'matrices';
}

export function EncounterMatrixModal({
  dataset,
  isAssistOptionEnabled,
  enabledDatasetToggles,
  toolPayload,
  onNavigate,
  onClose,
}: ExtraHeaderToolRenderProps) {
  useModalBehavior(true, onClose);

  const parsedPayload = isEncounterMatrixPayload(toolPayload) ? toolPayload : null;

  const showEncounterRoller = isAssistOptionEnabled('encounter-roller');
  const showMatrixDestinyRoller = isAssistOptionEnabled('matrix-destiny-roller');
  const anniversaryActive = Boolean(enabledDatasetToggles?.anniversary40);
  const anniversaryData = useMemo(
    () => (anniversaryActive ? extractAnniversary40(dataset) : null),
    [anniversaryActive, dataset],
  );
  const rules = anniversaryData?.rules ?? null;

  const extras = useMemo(() => extractArabianExtras(dataset), [dataset]);
  const sortedTables = useMemo(
    () => (extras ? getSortedEncounterTables(extras.encounterTables) : []),
    [extras],
  );
  const sortedMatrices = useMemo(
    () => (extras ? getSortedReactionMatrices(extras.reactionMatrices) : []),
    [extras],
  );

  const hasEncounterKind = useMemo(
    () => sortedTables.some((t) => t.kind === 'encounter'),
    [sortedTables],
  );
  const hasAdjectiveKind = useMemo(
    () => sortedTables.some((t) => t.kind === 'adjective'),
    [sortedTables],
  );

  const initialTableId =
    parsedPayload?.tab === 'tables' &&
    parsedPayload.tableId &&
    extras &&
    Object.hasOwn(extras.encounterTables, parsedPayload.tableId)
      ? parsedPayload.tableId
      : (sortedTables[0]?.id ?? '');
  const initialMatrixId =
    parsedPayload?.tab === 'matrices' &&
    parsedPayload.matrixId &&
    extras &&
    Object.hasOwn(extras.reactionMatrices, parsedPayload.matrixId)
      ? parsedPayload.matrixId
      : (sortedMatrices[0]?.id ?? '');

  const [tab, setTab] = useState<ModalTab>(() => {
    if (
      parsedPayload?.tab === 'matrices' &&
      parsedPayload.matrixId &&
      extras &&
      Object.hasOwn(extras.reactionMatrices, parsedPayload.matrixId)
    ) {
      return 'matrices';
    }
    if (
      parsedPayload?.tab === 'tables' &&
      parsedPayload.tableId &&
      extras &&
      Object.hasOwn(extras.encounterTables, parsedPayload.tableId)
    ) {
      return 'tables';
    }
    return sortedTables.length > 0 ? 'tables' : 'matrices';
  });
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const [tableQuery, setTableQuery] = useState<string>(initialTableId);
  const [selectedTableId, setSelectedTableId] = useState<string>(initialTableId);
  const [modifier, setModifier] = useState<number>(0);
  const [rollSummary, setRollSummary] = useState<RollSummary | null>(null);

  const [selectedMatrixId, setSelectedMatrixId] = useState<string>(initialMatrixId);
  const [selectedRowIdx, setSelectedRowIdx] = useState<number | null>(null);
  const [rowSearch, setRowSearch] = useState<string>('');
  const [selectedActionIdx, setSelectedActionIdx] = useState<number | null>(null);
  const [destinyFace, setDestinyFace] = useState<DestinyDieFace>('0');
  const [encounterOrigin, setEncounterOrigin] = useState<EncounterOrigin | null>(null);
  const [masterSkillsOpen, setMasterSkillsOpen] = useState(false);
  const [selectedMultiSkill, setSelectedMultiSkill] = useState<string | null>(null);

  useEffect(() => {
    if (!parsedPayload || !extras) return;
    if (
      parsedPayload.tab === 'tables' &&
      parsedPayload.tableId &&
      Object.hasOwn(extras.encounterTables, parsedPayload.tableId)
    ) {
      setTab('tables');
      setTableFilter('all');
      setSelectedTableId(parsedPayload.tableId);
      setTableQuery(parsedPayload.tableId);
      setRollSummary(null);
      setEncounterOrigin(null);
    } else if (
      parsedPayload.tab === 'matrices' &&
      parsedPayload.matrixId &&
      Object.hasOwn(extras.reactionMatrices, parsedPayload.matrixId)
    ) {
      setTab('matrices');
      setSelectedMatrixId(parsedPayload.matrixId);
      setSelectedRowIdx(null);
      setSelectedActionIdx(null);
      setRowSearch('');
      setDestinyFace('0');
      setEncounterOrigin(null);
    }
  }, [extras, parsedPayload]);

  useEffect(() => {
    if (tab === 'rules' && !rules) {
      setTab(sortedTables.length > 0 ? 'tables' : 'matrices');
    }
  }, [rules, sortedTables.length, tab]);

  useEffect(() => {
    if (extras && selectedMatrixId && !extras.reactionMatrices[selectedMatrixId]) {
      setSelectedMatrixId(sortedMatrices[0]?.id ?? '');
      setSelectedRowIdx(null);
      setSelectedActionIdx(null);
    }
  }, [extras, selectedMatrixId, sortedMatrices]);

  useEffect(() => {
    if (extras && selectedTableId && !extras.encounterTables[selectedTableId]) {
      const nextId = sortedTables[0]?.id ?? '';
      setSelectedTableId(nextId);
      setTableQuery(nextId);
    }
  }, [extras, selectedTableId, sortedTables]);

  const visibleTables = useMemo(() => {
    if (tableFilter === 'all') return sortedTables;
    return sortedTables.filter((t) => t.kind === tableFilter);
  }, [sortedTables, tableFilter]);

  const activeTable: EncounterTable | undefined =
    (extras && extras.encounterTables[selectedTableId]) ||
    visibleTables[0] ||
    sortedTables[0];

  const activeMatrix: ReactionMatrix | undefined =
    (extras && extras.reactionMatrices[selectedMatrixId]) || sortedMatrices[0];

  const filteredMatrixRows = useMemo(
    () => (activeMatrix ? filterMatrixRows(activeMatrix.rows, rowSearch) : []),
    [activeMatrix, rowSearch],
  );

  const selectedRow =
    activeMatrix && selectedRowIdx !== null
      ? activeMatrix.rows[selectedRowIdx] ?? null
      : null;

  const baseParagraph =
    selectedRow && selectedActionIdx !== null
      ? selectedRow.cells[selectedActionIdx] ?? null
      : null;

  const resolvedParagraphId =
    baseParagraph !== null
      ? String(resolveMatrixParagraph(baseParagraph, destinyFace))
      : null;

  const resolvedExists =
    resolvedParagraphId !== null &&
    Object.hasOwn(dataset.entries, resolvedParagraphId);

  const handleSelectTable = (tableId: string) => {
    setSelectedTableId(tableId);
    setTableQuery(tableId);
    setRollSummary(null);
  };

  const handleTableQueryChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '').slice(0, 3);
    setTableQuery(cleaned);
    if (cleaned && extras && Object.hasOwn(extras.encounterTables, cleaned)) {
      setSelectedTableId(cleaned);
      setRollSummary(null);
    }
  };

  const handleRollTable = (dieSides: 6 | 12) => {
    const res = rollEncounterTableValue(dieSides, modifier);
    setRollSummary({ dieSides, ...res });
  };

  const handlePickEncounterRow = (table: EncounterTable, roll: number, label: string, matrixId: string) => {
    const normalizedMatrix = matrixId.toUpperCase();
    const targetMatrix = extras?.reactionMatrices[normalizedMatrix];
    setSelectedMatrixId(normalizedMatrix);
    setEncounterOrigin({ tableId: table.id, roll, label, kind: table.kind });
    setRowSearch('');
    setSelectedActionIdx(null);
    setDestinyFace('0');

    if (targetMatrix) {
      const matchedIdx = matchEncounterToMatrixRow(targetMatrix, label);
      setSelectedRowIdx(matchedIdx);
    } else {
      setSelectedRowIdx(null);
    }
    setTab('matrices');
  };

  const handleSelectMatrix = (matrixId: string) => {
    setSelectedMatrixId(matrixId);
    setSelectedRowIdx(null);
    setRowSearch('');
    setSelectedActionIdx(null);
    setDestinyFace('0');
    setEncounterOrigin(null);
  };

  useEffect(() => {
    setMasterSkillsOpen(false);
    setSelectedMultiSkill(null);
  }, [selectedActionIdx, selectedRowIdx, selectedMatrixId, tab]);

  const masterSkills = useMemo(
    () =>
      baseParagraph !== null
        ? findMasterSkillsForMatrixBase(dataset, baseParagraph)
        : [],
    [baseParagraph, dataset],
  );

  const selectedMultiSkillOption = useMemo(
    () =>
      selectedMultiSkill
        ? masterSkills.find((opt) => opt.skill === selectedMultiSkill) ?? null
        : null,
    [masterSkills, selectedMultiSkill],
  );

  const jumpToParagraph = (paragraphId: string) => {
    const resolved =
      activeMatrix && selectedRow
        ? resolveEncounterEntity({
            matrixId: activeMatrix.id,
            matrixRowLabel: selectedRow.label,
            encounterOriginLabel: encounterOrigin?.label ?? null,
            encounterTableKind: encounterOrigin?.kind ?? null,
          })
        : null;
    onNavigate(
      paragraphId,
      resolved
        ? {
            encounterEntity: resolved.entity,
            encounterLabel: resolved.displayLabel,
          }
        : undefined,
    );
    onClose();
  };

  const handleJump = () => {
    if (!resolvedParagraphId) return;
    jumpToParagraph(resolvedParagraphId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Encounter Tables and Reaction Matrices"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:rounded-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-2 border-b px-4 py-3.5 sm:px-5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <p
              className="font-display text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Table Companion
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className="font-display truncate text-lg font-bold"
                style={{ color: 'var(--accent-primary)' }}
              >
                Encounters &amp; Matrices
              </h2>
              {anniversaryActive && (
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  style={{
                    backgroundColor: 'var(--accent-gold-soft)',
                    borderColor: 'var(--accent-gold)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  40th Anniv.
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Encounters and Matrices"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!extras ? (
          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
            <div
              className="rounded-xl border p-4 text-sm"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                No Encounter Tables or Reaction Matrices loaded
              </p>
              <p className="mt-1.5 leading-relaxed">
                Compile your local <code>tales.json</code> with{' '}
                <code>--matrices-json</code> and import it in Settings to unlock all
                Encounter Tables (1–121) and Reaction Matrices (A–O).
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Mode Tabs */}
            <div
              className={`grid gap-1.5 border-b px-4 py-2.5 sm:px-5 ${
                rules ? 'grid-cols-3' : 'grid-cols-2'
              }`}
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setTab('tables')}
                disabled={sortedTables.length === 0}
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-45"
                style={{
                  backgroundColor:
                    tab === 'tables' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  borderColor:
                    tab === 'tables' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: tab === 'tables' ? '#ffffff' : 'var(--text-primary)',
                }}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Tables ({sortedTables.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('matrices')}
                disabled={sortedMatrices.length === 0}
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-45"
                style={{
                  backgroundColor:
                    tab === 'matrices' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  borderColor:
                    tab === 'matrices' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: tab === 'matrices' ? '#ffffff' : 'var(--text-primary)',
                }}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span>Matrices ({sortedMatrices.length})</span>
              </button>
              {rules && (
                <button
                  type="button"
                  onClick={() => setTab('rules')}
                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors"
                  style={{
                    backgroundColor:
                      tab === 'rules' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    borderColor:
                      tab === 'rules' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    color: tab === 'rules' ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Rules</span>
                </button>
              )}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5">
              {tab === 'tables' && activeTable && (
                <div className="space-y-3.5">
                  {/* Table Picker Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="relative flex min-w-[7.5rem] flex-1 items-center">
                      <span
                        className="pointer-events-none absolute left-3 text-xs font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Table #
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={tableQuery}
                        onChange={(e) => handleTableQueryChange(e.target.value)}
                        aria-label="Encounter table number"
                        placeholder="1–121"
                        className="h-10 w-full rounded-xl border pr-3 pl-16 text-sm font-bold outline-none focus:ring-2"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>

                    {hasEncounterKind && hasAdjectiveKind && (
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ['all', 'All'],
                            ['encounter', '1–83'],
                            ['adjective', '84–121'],
                          ] as const
                        ).map(([kind, label]) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => setTableFilter(kind)}
                            className="min-h-9 rounded-lg border px-2.5 text-xs font-semibold transition-colors"
                            style={{
                              backgroundColor:
                                tableFilter === kind
                                  ? 'var(--accent-gold-soft)'
                                  : 'var(--bg-elevated)',
                              borderColor:
                                tableFilter === kind
                                  ? 'var(--accent-gold)'
                                  : 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Table Strip */}
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto rounded-xl border p-2"
                    style={{
                      backgroundColor: 'var(--bg-page)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {visibleTables.map((t) => {
                      const selected = t.id === activeTable.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleSelectTable(t.id)}
                          className="min-h-8 min-w-[2.25rem] rounded-lg border px-2 text-xs font-bold transition-colors"
                          style={{
                            backgroundColor: selected
                              ? 'var(--accent-primary)'
                              : 'var(--bg-surface)',
                            borderColor: selected
                              ? 'var(--accent-primary)'
                              : 'var(--border-subtle)',
                            color: selected ? '#ffffff' : 'var(--text-primary)',
                          }}
                        >
                          {t.id}
                        </button>
                      );
                    })}
                  </div>

                  {/* Always-visible Roll Formula Reminder */}
                  <div
                    className="rounded-xl border px-3 py-2 text-xs leading-snug"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      className="font-display font-bold uppercase tracking-wide"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Roll:{' '}
                    </span>
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      1d6
                    </span>
                    {' + '}
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      space #
                    </span>
                    {' + '}
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Destiny
                    </span>
                    {' bonus '}
                    <span style={{ color: 'var(--text-muted)' }}>
                      (+1 at{' '}
                      <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        3–4 D
                      </span>
                      , +2 at{' '}
                      <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        5+ D
                      </span>
                      {' · max '}
                      <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        12
                      </span>
                      )
                    </span>
                  </div>

                  {/* Roll Toolbar */}
                  {showEncounterRoller && (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[11px] font-semibold uppercase tracking-wide"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Mod
                        </span>
                        <button
                          type="button"
                          onClick={() => setModifier((m) => Math.max(-5, m - 1))}
                          aria-label="Decrease encounter roll modifier"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className="min-w-7 text-center text-xs font-bold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {modifier >= 0 ? `+${modifier}` : modifier}
                        </span>
                        <button
                          type="button"
                          onClick={() => setModifier((m) => Math.min(8, m + 1))}
                          aria-label="Increase encounter roll modifier"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRollTable(6)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold text-white"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            borderColor: 'var(--accent-primary)',
                          }}
                        >
                          <Dices className="h-3.5 w-3.5" />
                          <span>1d6</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRollTable(12)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Dices className="h-3.5 w-3.5" />
                          <span>1d12</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {showEncounterRoller && rollSummary && (
                    <div
                      className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--accent-gold-soft)',
                        borderColor: 'var(--accent-gold)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span>
                        Rolled 1d{rollSummary.dieSides} ({rollSummary.dieRoll})
                        {rollSummary.modifier !== 0 &&
                          ` ${rollSummary.modifier > 0 ? `+ ${rollSummary.modifier}` : `− ${Math.abs(rollSummary.modifier)}`}`}{' '}
                        → Row <strong>#{rollSummary.clampedRoll}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setRollSummary(null)}
                        className="text-[11px] underline opacity-80"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  {/* Active Table Header */}
                  <div className="flex items-center justify-between">
                    <h3
                      className="font-display text-sm font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Table {activeTable.id}
                      {activeTable.kind === 'adjective' && activeTable.matrix
                        ? ` · Matrix ${activeTable.matrix}`
                        : ''}
                    </h3>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Tap row to open matrix
                    </span>
                  </div>

                  {/* 12 Rows */}
                  <div className="space-y-1.5">
                    {activeTable.rows.map((row) => {
                      const isRolled = showEncounterRoller && rollSummary?.clampedRoll === row.roll;
                      return (
                        <button
                          key={`${activeTable.id}-${row.roll}`}
                          type="button"
                          onClick={() =>
                            handlePickEncounterRow(
                              activeTable,
                              row.roll,
                              row.label,
                              row.matrix,
                            )
                          }
                          className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors hover:opacity-95"
                          style={{
                            backgroundColor: isRolled
                              ? 'var(--accent-gold-soft)'
                              : 'var(--bg-elevated)',
                            borderColor: isRolled
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-extrabold"
                              style={{
                                backgroundColor: isRolled
                                  ? 'var(--accent-primary)'
                                  : 'var(--bg-surface)',
                                color: isRolled ? '#ffffff' : 'var(--text-primary)',
                              }}
                            >
                              {row.roll}
                            </span>
                            <span className="truncate text-sm font-semibold">
                              {row.label}
                            </span>
                          </div>
                          <span
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-gold-soft)',
                              borderColor: 'var(--accent-gold)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span>Matrix {row.matrix}</span>
                            <ArrowRight className="h-3 w-3" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'matrices' && activeMatrix && (
                <div className="space-y-3.5">
                  {encounterOrigin && (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span>
                        From Table <strong>#{encounterOrigin.tableId}</strong> · Roll{' '}
                        {encounterOrigin.roll} · <strong>{encounterOrigin.label}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setTab('tables')}
                        className="inline-flex items-center gap-1 font-bold underline"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>Back to Table</span>
                      </button>
                    </div>
                  )}

                  {/* Matrix Letter Selector */}
                  <div className="flex flex-wrap gap-1.5">
                    {sortedMatrices.map((mat) => {
                      const active = mat.id === activeMatrix.id;
                      return (
                        <button
                          key={mat.id}
                          type="button"
                          onClick={() => handleSelectMatrix(mat.id)}
                          className="inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-lg border px-2.5 font-display text-sm font-bold transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'var(--accent-primary)'
                              : 'var(--bg-elevated)',
                            borderColor: active
                              ? 'var(--accent-primary)'
                              : 'var(--border-subtle)',
                            color: active ? '#ffffff' : 'var(--text-primary)',
                          }}
                        >
                          {mat.id}
                        </button>
                      );
                    })}
                  </div>

                  {/* Step A: Pick Matrix Row */}
                  {!selectedRow ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3
                          className="font-display text-sm font-bold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          Matrix {activeMatrix.id} — Choose Encounter
                        </h3>
                        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          {activeMatrix.rows.length} entries
                        </span>
                      </div>

                      {activeMatrix.rows.length > 5 && (
                        <label className="relative block">
                          <Search
                            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                            style={{ color: 'var(--text-muted)' }}
                          />
                          <input
                            type="text"
                            value={rowSearch}
                            onChange={(e) => setRowSearch(e.target.value)}
                            placeholder={`Filter Matrix ${activeMatrix.id}...`}
                            aria-label={`Filter Matrix ${activeMatrix.id} rows`}
                            className="h-10 w-full rounded-xl border pr-3 pl-9 text-sm outline-none focus:ring-2"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-strong)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </label>
                      )}

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {filteredMatrixRows.map(({ row, index }) => (
                          <button
                            key={`${activeMatrix.id}-row-${index}`}
                            type="button"
                            onClick={() => {
                              setSelectedRowIdx(index);
                              setSelectedActionIdx(null);
                              setDestinyFace('0');
                            }}
                            className="flex min-h-10 items-center justify-between rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors hover:opacity-90"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span className="truncate">{row.label}</span>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: 'var(--text-muted)' }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    /* Step B: Action & Destiny Die */
                    <div className="space-y-4">
                      <div
                        className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          borderColor: 'var(--accent-gold)',
                        }}
                      >
                        <div>
                          <p
                            className="text-[11px] font-bold uppercase tracking-wider"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Matrix {activeMatrix.id}
                          </p>
                          <p
                            className="font-display text-base font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {selectedRow.label}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRowIdx(null);
                            setSelectedActionIdx(null);
                          }}
                          className="rounded-lg border px-2.5 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          Change
                        </button>
                      </div>

                      <div>
                        <p
                          className="mb-2 text-xs font-bold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Choose Player Action
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {activeMatrix.actions.map((action, actionIdx) => {
                            const cellVal = selectedRow.cells[actionIdx];
                            const disabled = cellVal === null || cellVal === undefined;
                            const isSelected = selectedActionIdx === actionIdx;
                            return (
                              <button
                                key={`${activeMatrix.id}-act-${actionIdx}`}
                                type="button"
                                disabled={disabled}
                                onClick={() => setSelectedActionIdx(actionIdx)}
                                className="flex min-h-11 items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors disabled:opacity-40"
                                style={{
                                  backgroundColor: isSelected
                                    ? 'var(--accent-primary)'
                                    : 'var(--bg-elevated)',
                                  borderColor: isSelected
                                    ? 'var(--accent-primary)'
                                    : 'var(--border-subtle)',
                                  color: isSelected ? '#ffffff' : 'var(--text-primary)',
                                }}
                              >
                                <span className="leading-snug">{action}</span>
                                {disabled && (
                                  <span className="text-[10px] font-semibold uppercase opacity-75">
                                    N/A
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {selectedActionIdx !== null && baseParagraph !== null && resolvedParagraphId && (
                        <div
                          className="space-y-3 rounded-2xl border p-4"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-strong)',
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p
                                className="text-[11px] font-bold uppercase tracking-wider"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {activeMatrix.actions[selectedActionIdx]} · Base #{baseParagraph}
                              </p>
                              <p
                                className="font-display text-lg font-extrabold"
                                style={{ color: 'var(--accent-primary)' }}
                              >
                                Paragraph #{resolvedParagraphId}
                              </p>
                              {!resolvedExists && (
                                <p
                                  className="text-[11px] font-medium"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  Not in currently loaded codex
                                </p>
                              )}
                            </div>

                            {showMatrixDestinyRoller && (
                              <button
                                type="button"
                                onClick={() => setDestinyFace(rollDestinyDie())}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-strong)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>Roll Destiny Die</span>
                              </button>
                            )}
                          </div>

                          {/* Collapsible spoiler-safe Master Skills preview */}
                          <div
                            className="overflow-hidden rounded-xl border"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: masterSkillsOpen
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setMasterSkillsOpen((prev) => !prev);
                                setSelectedMultiSkill(null);
                              }}
                              aria-expanded={masterSkillsOpen}
                              className="flex min-h-9 w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-bold transition-opacity hover:opacity-85"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Award
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: 'var(--accent-primary)' }}
                                />
                                <span>Check Master Skills</span>
                              </span>
                              {masterSkillsOpen ? (
                                <ChevronUp
                                  className="h-4 w-4 shrink-0"
                                  style={{ color: 'var(--text-muted)' }}
                                />
                              ) : (
                                <ChevronDown
                                  className="h-4 w-4 shrink-0"
                                  style={{ color: 'var(--text-muted)' }}
                                />
                              )}
                            </button>

                            {masterSkillsOpen && (
                              <div
                                className="space-y-2.5 border-t px-3 py-2.5"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                {masterSkills.length === 0 ? (
                                  <p
                                    className="text-xs leading-relaxed"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    No skills listed across #{baseParagraph - 1}, #{baseParagraph},{' '}
                                    #{baseParagraph + 1} — roll the Destiny Die.
                                  </p>
                                ) : (
                                  <>
                                    <p
                                      className="text-[11px] leading-snug"
                                      style={{ color: 'var(--text-muted)' }}
                                    >
                                      Tap a Master skill you own to jump directly without rolling
                                      (mandatory flags hidden):
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {masterSkills.map((opt) => {
                                        const isMulti = opt.paragraphIds.length > 1;
                                        const isSelected = selectedMultiSkill === opt.skill;
                                        return (
                                          <button
                                            key={opt.skill}
                                            type="button"
                                            onClick={() => {
                                              if (isMulti) {
                                                setSelectedMultiSkill((prev) =>
                                                  prev === opt.skill ? null : opt.skill,
                                                );
                                              } else {
                                                jumpToParagraph(opt.paragraphIds[0]);
                                              }
                                            }}
                                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-85"
                                            style={{
                                              backgroundColor: isSelected
                                                ? 'var(--accent-primary)'
                                                : 'var(--accent-gold-soft)',
                                              borderColor: isSelected
                                                ? 'var(--accent-primary)'
                                                : 'var(--accent-gold)',
                                              color: isSelected ? '#ffffff' : 'var(--text-primary)',
                                            }}
                                          >
                                            <span>{opt.skill}</span>
                                            {isMulti && (
                                              <span
                                                className="text-[10px] font-bold opacity-80"
                                              >
                                                ({opt.paragraphIds.length})
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {selectedMultiSkillOption && (
                                      <div
                                        className="flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-2"
                                        style={{
                                          backgroundColor: 'var(--bg-elevated)',
                                          borderColor: 'var(--border-subtle)',
                                        }}
                                      >
                                        <span
                                          className="mr-1 text-[11px] font-semibold"
                                          style={{ color: 'var(--text-secondary)' }}
                                        >
                                          {selectedMultiSkillOption.skill} appears in:
                                        </span>
                                        {selectedMultiSkillOption.paragraphIds.map((pid) => (
                                          <button
                                            key={pid}
                                            type="button"
                                            onClick={() => jumpToParagraph(pid)}
                                            className="min-h-7 rounded-md border px-2 py-0.5 text-xs font-bold transition-opacity hover:opacity-85"
                                            style={{
                                              backgroundColor: 'var(--accent-primary)',
                                              borderColor: 'var(--accent-primary)',
                                              color: '#ffffff',
                                            }}
                                          >
                                            #{pid}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            {DESTINY_FACES.map(({ face, symbol, sub }) => {
                              const active = destinyFace === face;
                              return (
                                <button
                                  key={face}
                                  type="button"
                                  onClick={() => setDestinyFace(face)}
                                  className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl border py-1.5 transition-colors"
                                  style={{
                                    backgroundColor: active
                                      ? 'var(--accent-gold-soft)'
                                      : 'var(--bg-surface)',
                                    borderColor: active
                                      ? 'var(--accent-gold)'
                                      : 'var(--border-subtle)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  <DestinyFaceIcon symbol={symbol} className="block h-4 w-4" />
                                  <span
                                    className="text-[10px] leading-none font-semibold"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    {sub}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={handleJump}
                            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
                            style={{ backgroundColor: 'var(--accent-primary)' }}
                          >
                            <span>Open Paragraph #{resolvedParagraphId}</span>
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {tab === 'rules' && rules && (
                <div className="space-y-3.5">
                  <div
                    className="rounded-xl border p-4"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <h3
                      className="font-display text-base font-bold"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      {rules.title}
                    </h3>
                    {rules.intro && (
                      <p
                        className="mt-2 text-sm leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {rules.intro}
                      </p>
                    )}
                    {rules.goldenRule && (
                      <p
                        className="mt-3 rounded-lg border px-3 py-2 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          borderColor: 'var(--accent-gold)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {rules.goldenRule}
                      </p>
                    )}
                  </div>

                  {rules.sections.map((section) => (
                    <div
                      key={section.heading}
                      className="rounded-xl border p-3.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <h4
                        className="font-display text-sm font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {section.heading}
                      </h4>
                      <div className="mt-1.5 space-y-2">
                        {section.body.map((para, idx) => (
                          <p
                            key={`${section.heading}-${idx}`}
                            className="text-sm leading-relaxed"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {para}
                          </p>
                        ))}
                      </div>
                      {section.table && section.table.rows.length > 0 && (
                        <div className="mt-3 overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                          <table className="w-full text-left text-xs">
                            <thead style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}>
                              <tr>
                                {section.table.headers.map((header) => (
                                  <th key={header} className="px-3 py-2 font-bold uppercase tracking-wide">
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                              {section.table.rows.map((row, rIdx) => (
                                <tr key={`${section.heading}-r-${rIdx}`} style={{ backgroundColor: 'var(--bg-page)' }}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={`${section.heading}-r-${rIdx}-c-${cIdx}`}
                                      className="px-3 py-1.5 font-semibold"
                                      style={{ color: 'var(--text-primary)' }}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
