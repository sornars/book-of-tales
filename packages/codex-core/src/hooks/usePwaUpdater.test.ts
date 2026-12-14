import { describe, expect, it } from 'vitest';
import {
  hasWaitingUpdate,
  shouldRunBackgroundUpdateCheck,
} from './usePwaUpdater';

describe('usePwaUpdater helpers', () => {
  it('throttles background update checks by throttle window', () => {
    expect(shouldRunBackgroundUpdateCheck(0, 1_000)).toBe(true);
    expect(shouldRunBackgroundUpdateCheck(10_000, 40_000, 60_000)).toBe(false);
    expect(shouldRunBackgroundUpdateCheck(10_000, 70_000, 60_000)).toBe(true);
    expect(shouldRunBackgroundUpdateCheck(10_000, 90_000, 60_000)).toBe(true);
  });

  it('detects waiting updates only when both controller and waiting worker exist', () => {
    const fakeWorker = {} as ServiceWorker;
    expect(hasWaitingUpdate({ waiting: fakeWorker }, true)).toBe(true);
    expect(hasWaitingUpdate({ waiting: fakeWorker }, false)).toBe(false);
    expect(hasWaitingUpdate({ waiting: null }, true)).toBe(false);
    expect(hasWaitingUpdate(null, true)).toBe(false);
    expect(hasWaitingUpdate(undefined, true)).toBe(false);
  });
});
