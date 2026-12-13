import { describe, expect, it } from 'vitest';
import { appendDigit, backspaceDigit, shouldAutoJump } from './numpad';

describe('numpad helpers', () => {
  it('appends single digits up to maxLen and ignores non-digits', () => {
    let val = '';
    val = appendDigit(val, '1');
    val = appendDigit(val, '0');
    val = appendDigit(val, '3');
    val = appendDigit(val, '5');
    expect(val).toBe('1035');
    expect(appendDigit(val, '9')).toBe('1035');
    expect(appendDigit('10', 'a')).toBe('10');
    expect(appendDigit('10', '12')).toBe('10');
  });

  it('removes the trailing digit on backspace', () => {
    expect(backspaceDigit('1035')).toBe('103');
    expect(backspaceDigit('1')).toBe('');
    expect(backspaceDigit('')).toBe('');
  });

  it('only auto-jumps when enabled, 4 digits long, and present in availableIds', () => {
    const ids = new Set(['1000', '1035', 'epilogue']);
    expect(shouldAutoJump('1035', true, ids)).toBe(true);
    expect(shouldAutoJump('1035', false, ids)).toBe(false);
    expect(shouldAutoJump('103', true, ids)).toBe(false);
    expect(shouldAutoJump('1099', true, ids)).toBe(false);
  });
});
