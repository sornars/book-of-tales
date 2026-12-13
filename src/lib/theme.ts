import type { ResolvedTheme, ThemeMode } from '../types/tale';

/**
 * Normalize a persisted theme mode value, falling back to 'system'
 * if localStorage contains unexpected or corrupted data.
 */
export function normalizeThemeMode(value: unknown): ThemeMode {
  if (value === 'parchment' || value === 'candlelight' || value === 'system') {
    return value;
  }
  return 'system';
}

/**
 * Resolve the effective theme ('parchment' or 'candlelight') from the user's
 * selected mode and the OS color scheme preference.
 */
export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): ResolvedTheme {
  const normalized = normalizeThemeMode(mode);
  if (normalized === 'candlelight') return 'candlelight';
  if (normalized === 'parchment') return 'parchment';
  return systemPrefersDark ? 'candlelight' : 'parchment';
}

/**
 * Advance through the theme cycle: system -> parchment -> candlelight -> system.
 */
export function nextThemeMode(mode: ThemeMode): ThemeMode {
  const normalized = normalizeThemeMode(mode);
  if (normalized === 'system') return 'parchment';
  if (normalized === 'parchment') return 'candlelight';
  return 'system';
}
