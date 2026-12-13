export function appendDigit(current: string, digit: string, maxLen = 4): string {
  if (!/^\d$/.test(digit)) {
    return current;
  }
  if (current.length >= maxLen) {
    return current;
  }
  return current + digit;
}

export function backspaceDigit(current: string): string {
  if (!current) {
    return '';
  }
  return current.slice(0, -1);
}

export function shouldAutoJump(
  value: string,
  autoJump: boolean,
  availableIds: Set<string>,
): boolean {
  return autoJump && value.length === 4 && availableIds.has(value);
}
