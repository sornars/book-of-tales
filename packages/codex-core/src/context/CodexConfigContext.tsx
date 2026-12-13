import { createContext, useContext } from 'react';
import type { GameConfig } from '../types/config';

const CodexConfigContext = createContext<GameConfig | null>(null);

export const CodexConfigProvider = CodexConfigContext.Provider;

export function useCodexConfig(): GameConfig {
  const ctx = useContext(CodexConfigContext);
  if (!ctx) {
    throw new Error('useCodexConfig must be used inside <CodexApp />');
  }
  return ctx;
}
