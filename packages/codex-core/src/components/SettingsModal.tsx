import {
  Database,
  Dices,
  Layers,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  Type,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useCodexConfig } from '../context/CodexConfigContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import type { PwaUpdaterState, PwaUpdateStatus } from '../hooks/usePwaUpdater';
import type { SpeechReaderState } from '../hooks/useSpeechReader';
import { isAssistFeatureEnabled, type AssistOptionsState } from '../lib/assistOptions';
import { SPEECH_RATE_PRESETS } from '../lib/speech';
import type { CodexOrigin } from '../lib/talesLoader';
import type { DatasetToggleConfig, ReaderToggleConfig } from '../types/config';
import type { FontScale, ResolvedTheme, TalesDataset, ThemeMode } from '../types/tale';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  onSelectTheme: (mode: ThemeMode) => void;
  fontScale: FontScale;
  onSelectFontScale: (scale: FontScale) => void;
  autoJumpEnabled: boolean;
  onToggleAutoJump: () => void;
  skillAssistEnabled: boolean;
  onToggleSkillAssist: () => void;
  assistOptions: AssistOptionsState;
  onToggleAssistOption: (optionId: string) => void;
  wakeLockEnabled: boolean;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  onToggleWakeLock: () => void;
  dataset: TalesDataset;
  codexOrigin: CodexOrigin;
  onOpenCodexManager: () => void;
  pwaUpdate: PwaUpdaterState;
  speech?: SpeechReaderState;
  readerToggles?: ReaderToggleConfig[];
  readerToggleValues?: Record<string, boolean>;
  onToggleReaderToggle?: (toggleId: string) => void;
  datasetToggles?: DatasetToggleConfig[];
  datasetToggleValues?: Record<string, boolean>;
  onToggleDatasetToggle?: (toggleId: string) => void;
}

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  Icon: typeof Monitor;
}> = [
  { id: 'system', label: 'System', Icon: Monitor },
  { id: 'parchment', label: 'Parchment', Icon: Sun },
  { id: 'candlelight', label: 'Candlelight', Icon: Moon },
];

const FONT_OPTIONS: Array<{ id: FontScale; label: string; sample: string }> = [
  { id: 'sm', label: 'Small', sample: 'A-' },
  { id: 'md', label: 'Medium', sample: 'A' },
  { id: 'lg', label: 'Large', sample: 'A+' },
];

function SettingSwitch({
  checked,
  disabled = false,
  size = 'md',
  onToggle,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  size?: 'md' | 'sm';
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`relative inline-flex shrink-0 items-center rounded-full border transition-colors disabled:opacity-45 ${
        size === 'sm' ? 'h-6 w-10' : 'h-7 w-12'
      }`}
      style={{
        backgroundColor: checked ? 'var(--accent-primary)' : 'var(--bg-surface)',
        borderColor: checked ? 'var(--accent-primary)' : 'var(--border-strong)',
      }}
    >
      <span
        className={`inline-block rounded-full bg-white shadow transition-transform ${
          size === 'sm'
            ? `h-4 w-4 ${checked ? 'translate-x-5' : 'translate-x-0.5'}`
            : `h-5 w-5 ${checked ? 'translate-x-6' : 'translate-x-1'}`
        }`}
      />
    </button>
  );
}

export function SettingsModal({
  open,
  onClose,
  theme,
  resolvedTheme,
  onSelectTheme,
  fontScale,
  onSelectFontScale,
  autoJumpEnabled,
  onToggleAutoJump,
  skillAssistEnabled,
  onToggleSkillAssist,
  assistOptions,
  onToggleAssistOption,
  wakeLockEnabled,
  wakeLockSupported,
  wakeLockActive,
  onToggleWakeLock,
  dataset,
  codexOrigin,
  onOpenCodexManager,
  pwaUpdate,
  speech,
  readerToggles,
  readerToggleValues,
  onToggleReaderToggle,
  datasetToggles,
  datasetToggleValues,
  onToggleDatasetToggle,
}: SettingsModalProps) {
  const {
    autoJumpMode,
    autoJumpSettingLabel = 'Auto-jump on exact match',
    autoJumpSettingDescription = 'Jump immediately when typed digits uniquely match an entry.',
    tableAssist,
    themeLabels,
  } = useCodexConfig();
  useModalBehavior(open, onClose);

  if (!open) return null;

  const parchmentLabel = themeLabels?.parchment ?? 'Parchment';
  const candlelightLabel = themeLabels?.candlelight ?? 'Candlelight';
  const themeButtonLabels: Record<ThemeMode, string> = {
    system: 'System',
    parchment: parchmentLabel,
    candlelight: candlelightLabel,
  };

  const codexLabel =
    codexOrigin === 'indexeddb'
      ? 'Stored on device (IndexedDB)'
      : codexOrigin === 'local-file'
        ? 'Local dev codex (/tales.json)'
        : 'Built-in Sample Codex';

  const UPDATE_STATUS_TEXT: Record<PwaUpdateStatus, string> = {
    'update-available': 'A new version is ready to load.',
    checking: 'Checking for updates…',
    'up-to-date': 'You are running the latest version.',
    unsupported: 'Update checks require an installed production build.',
    error: 'Could not reach server to check for updates.',
    idle: 'Checks automatically when returning to the app.',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Reader Settings"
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
            <Settings className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <h2
              className="font-display text-base font-bold tracking-wide"
              style={{ color: 'var(--accent-primary)' }}
            >
              Table & Reader Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Theme */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Appearance
              </span>
              {theme === 'system' && (
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Using{' '}
                  {resolvedTheme === 'candlelight'
                    ? `${candlelightLabel} (Dark)`
                    : `${parchmentLabel} (Light)`}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Theme selection">
              {THEME_OPTIONS.map(({ id, Icon }) => {
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectTheme(id)}
                    className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-gold-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent-primary)' : 'var(--text-primary)',
                    }}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{themeButtonLabels[id]}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font Size */}
          <section className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} />
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Reading Text Size
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Reading text size">
              {FONT_OPTIONS.map(({ id, label, sample }) => {
                const active = fontScale === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectFontScale(id)}
                    className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-gold-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent-primary)' : 'var(--text-primary)',
                    }}
                  >
                    <span className="font-bold">{sample}</span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Toggles */}
          <section
            className="divide-y rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {autoJumpMode !== 'manual' && (
              <div className="flex items-center justify-between gap-3 p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {autoJumpSettingLabel}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {autoJumpSettingDescription}
                  </p>
                </div>
                <SettingSwitch
                  checked={autoJumpEnabled}
                  onToggle={onToggleAutoJump}
                  label={autoJumpSettingLabel}
                />
              </div>
            )}

            {tableAssist && (
              <div className="p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Dices className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                      <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {tableAssist.settingLabel}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {tableAssist.settingDescription}
                    </p>
                  </div>
                  <SettingSwitch
                    checked={skillAssistEnabled}
                    onToggle={onToggleSkillAssist}
                    label={tableAssist.settingLabel}
                  />
                </div>

                {skillAssistEnabled && tableAssist.options && tableAssist.options.length > 0 && (
                  <div
                    className="mt-3 ml-2 space-y-2.5 border-l-2 pl-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {tableAssist.options.map((opt) => {
                      const optChecked = isAssistFeatureEnabled(
                        true,
                        opt.id,
                        tableAssist,
                        assistOptions,
                      );
                      return (
                        <div key={opt.id} className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p
                              className="text-xs font-semibold"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {opt.label}
                            </p>
                            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {opt.description}
                            </p>
                          </div>
                          <SettingSwitch
                            size="sm"
                            checked={optChecked}
                            onToggle={() => onToggleAssistOption(opt.id)}
                            label={opt.label}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Keep Screen Awake
                  </p>
                  {wakeLockEnabled && wakeLockActive && (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-gold-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      Active
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {wakeLockSupported
                    ? 'Prevent phone auto-lock while reading entries aloud.'
                    : 'Not supported by this browser.'}
                </p>
              </div>
              <SettingSwitch
                checked={wakeLockSupported ? wakeLockEnabled : false}
                disabled={!wakeLockSupported}
                onToggle={onToggleWakeLock}
                label="Keep Screen Awake"
              />
            </div>

            {readerToggles &&
              readerToggles.length > 0 &&
              onToggleReaderToggle &&
              readerToggles.map((toggle) => {
                const checked = Boolean(readerToggleValues?.[toggle.id]);
                return (
                  <div
                    key={toggle.id}
                    className="flex items-center justify-between gap-3 p-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Sparkles
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--accent-primary)' }}
                        />
                        <p
                          className="text-sm font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {toggle.label}
                        </p>
                      </div>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {toggle.description}
                      </p>
                    </div>
                    <SettingSwitch
                      checked={checked}
                      onToggle={() => onToggleReaderToggle(toggle.id)}
                      label={toggle.label}
                    />
                  </div>
                );
              })}
          </section>

          {/* Expansions & Editions */}
          {datasetToggles && datasetToggles.length > 0 && onToggleDatasetToggle && (
            <section
              className="divide-y rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="px-3.5 pt-3 pb-1.5">
                <div className="flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  <span
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Expansions &amp; Editions
                  </span>
                </div>
              </div>
              {datasetToggles.map((toggle) => {
                const checked = Boolean(datasetToggleValues?.[toggle.id]);
                return (
                  <div
                    key={toggle.id}
                    className="flex items-center justify-between gap-3 p-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {toggle.label}
                      </p>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {toggle.description}
                      </p>
                    </div>
                    <SettingSwitch
                      checked={checked}
                      onToggle={() => onToggleDatasetToggle(toggle.id)}
                      label={toggle.label}
                    />
                  </div>
                );
              })}
            </section>
          )}

          {/* Read-Aloud Narration (TTS) */}
          {speech?.supported && (
            <section
              className="space-y-3 rounded-xl border p-3.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Read-Aloud Narration
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {speech.cloudConnected
                      ? 'Uses Gemini TTS (cached in R2) when online, with offline device fallback.'
                      : speech.deviceSpeechSupported
                        ? 'Uses your device voices offline. Connect Domain Sync for Gemini narration.'
                        : 'Listen to passages and revealed outcomes aloud.'}
                  </p>
                </div>
                <SettingSwitch
                  checked={speech.enabled}
                  onToggle={() => speech.setEnabled(!speech.enabled)}
                  label="Read-Aloud Narration"
                />
              </div>

              {speech.enabled && (
                <div className="space-y-3 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Narrator Engine
                    </span>
                    <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Narration engine">
                      <button
                        type="button"
                        aria-pressed={speech.engine === 'auto'}
                        onClick={() => speech.setEngine('auto')}
                        className="flex min-h-9 items-center justify-center rounded-xl border px-2.5 text-xs font-semibold transition-colors"
                        style={{
                          backgroundColor:
                            speech.engine === 'auto'
                              ? 'var(--accent-gold-soft)'
                              : 'var(--bg-surface)',
                          borderColor:
                            speech.engine === 'auto'
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                          color:
                            speech.engine === 'auto'
                              ? 'var(--accent-primary)'
                              : 'var(--text-primary)',
                        }}
                      >
                        Cloud Narrator
                      </button>
                      <button
                        type="button"
                        aria-pressed={speech.engine === 'device'}
                        disabled={!speech.deviceSpeechSupported}
                        onClick={() => speech.setEngine('device')}
                        className="flex min-h-9 items-center justify-center rounded-xl border px-2.5 text-xs font-semibold transition-colors disabled:opacity-45"
                        style={{
                          backgroundColor:
                            speech.engine === 'device'
                              ? 'var(--accent-gold-soft)'
                              : 'var(--bg-surface)',
                          borderColor:
                            speech.engine === 'device'
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                          color:
                            speech.engine === 'device'
                              ? 'var(--accent-primary)'
                              : 'var(--text-primary)',
                        }}
                      >
                        Device Voice
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Playback Speed
                    </span>
                    <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Narration playback speed">
                      {SPEECH_RATE_PRESETS.map((preset) => {
                        const active = Math.abs(speech.rate - preset) < 0.01;
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-pressed={active}
                            onClick={() => speech.setRate(preset)}
                            className="flex min-h-9 items-center justify-center rounded-xl border px-2 text-xs font-semibold tabular-nums transition-colors"
                            style={{
                              backgroundColor: active
                                ? 'var(--accent-gold-soft)'
                                : 'var(--bg-surface)',
                              borderColor: active
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                              color: active
                                ? 'var(--accent-primary)'
                                : 'var(--text-primary)',
                            }}
                          >
                            {preset}×
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {speech.voices.length > 0 && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="tts-device-voice-select"
                        className="block text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Device Fallback Voice
                      </label>
                      <select
                        id="tts-device-voice-select"
                        value={speech.voiceUri}
                        onChange={(e) => speech.setVoiceUri(e.target.value)}
                        className="min-h-9 w-full rounded-xl border px-2.5 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="">System Default (Auto)</option>
                        {speech.voices.map((voice) => (
                          <option key={voice.voiceURI} value={voice.voiceURI}>
                            {voice.name} ({voice.lang})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Codex Manager shortcut */}
          <section
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Book of Tales Codex
                </p>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {codexLabel} · {dataset.meta.entryCount.toLocaleString()} entries
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCodexManager();
              }}
              className="shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent-gold)',
                color: 'var(--accent-primary)',
              }}
            >
              Manage
            </button>
          </section>

          {/* App Updates */}
          <section
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: pwaUpdate.updateAvailable
                ? 'var(--accent-gold)'
                : 'var(--border-subtle)',
            }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${pwaUpdate.status === 'checking' ? 'animate-spin' : ''}`}
                  style={{ color: 'var(--accent-primary)' }}
                />
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  App Updates
                </p>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {UPDATE_STATUS_TEXT[pwaUpdate.status]}
              </p>
              {pwaUpdate.buildId && (
                <p className="mt-0.5 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Build {pwaUpdate.buildId.slice(0, 12)}
                </p>
              )}
            </div>
            {pwaUpdate.updateAvailable ? (
              <button
                type="button"
                onClick={pwaUpdate.applyUpdate}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={pwaUpdate.status === 'checking'}
                  onClick={() => void pwaUpdate.checkForUpdate()}
                  className="shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  Check
                </button>
                <button
                  type="button"
                  disabled={pwaUpdate.status === 'checking'}
                  onClick={() => void pwaUpdate.forceRefresh()}
                  title="Clear app shell cache & reload (keeps your loaded codex and bookmarks)"
                  className="shrink-0 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  Reload
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
