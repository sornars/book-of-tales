import { describe, expect, it } from 'vitest';
import { nextThemeMode, normalizeThemeMode, resolveTheme } from './theme';

describe('theme helpers', () => {
  it('normalizes valid theme modes and falls back to system for invalid inputs', () => {
    expect(normalizeThemeMode('system')).toBe('system');
    expect(normalizeThemeMode('parchment')).toBe('parchment');
    expect(normalizeThemeMode('candlelight')).toBe('candlelight');
    expect(normalizeThemeMode(null)).toBe('system');
    expect(normalizeThemeMode(undefined)).toBe('system');
    expect(normalizeThemeMode('dark')).toBe('system');
    expect(normalizeThemeMode(42)).toBe('system');
  });

  it('resolves system mode according to OS dark preference', () => {
    expect(resolveTheme('system', false)).toBe('parchment');
    expect(resolveTheme('system', true)).toBe('candlelight');
  });

  it('respects explicit parchment and candlelight overrides regardless of OS preference', () => {
    expect(resolveTheme('parchment', false)).toBe('parchment');
    expect(resolveTheme('parchment', true)).toBe('parchment');
    expect(resolveTheme('candlelight', false)).toBe('candlelight');
    expect(resolveTheme('candlelight', true)).toBe('candlelight');
  });

  it('cycles theme modes from system -> parchment -> candlelight -> system', () => {
    expect(nextThemeMode('system')).toBe('parchment');
    expect(nextThemeMode('parchment')).toBe('candlelight');
    expect(nextThemeMode('candlelight')).toBe('system');
    expect(nextThemeMode('unexpected' as never)).toBe('parchment');
  });
});
