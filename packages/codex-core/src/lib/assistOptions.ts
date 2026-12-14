import type { TableAssistConfig } from '../types/config';

export type AssistOptionsState = Record<string, boolean>;

export interface ResolvedAssistFlags {
  parentEnabled: boolean;
  contextBarEnabled: boolean;
  outcomeAssistEnabled: boolean;
  inlineRollEnabled: boolean;
  computedExtrasEnabled: boolean;
  anyEnabled: boolean;
  isOptionEnabled: (optionId: string) => boolean;
}

/**
 * Resolves whether an individual assist sub-feature is active under the parent toggle.
 */
export function isAssistFeatureEnabled(
  parentEnabled: boolean,
  optionId: string | undefined,
  config: TableAssistConfig | undefined,
  storedOptions: AssistOptionsState,
): boolean {
  if (!parentEnabled) {
    return false;
  }
  if (!optionId) {
    return true;
  }
  const def = config?.options?.find((opt) => opt.id === optionId);
  if (!def) {
    return true;
  }
  const stored = storedOptions[optionId];
  if (typeof stored === 'boolean') {
    return stored;
  }
  return def.defaultEnabled ?? true;
}

/**
 * Computes all effective assist flags for a reader session from parent + sub-option settings.
 */
export function resolveAssistFlags(
  parentEnabled: boolean,
  config: TableAssistConfig | undefined,
  storedOptions: AssistOptionsState,
): ResolvedAssistFlags {
  const isOptionEnabled = (optionId: string) =>
    isAssistFeatureEnabled(parentEnabled, optionId, config, storedOptions);

  const options = config?.options;
  const anyEnabled =
    parentEnabled &&
    (!options?.length || options.some((opt) => isOptionEnabled(opt.id)));

  return {
    parentEnabled,
    contextBarEnabled: isAssistFeatureEnabled(
      parentEnabled,
      config?.contextBarOptionId,
      config,
      storedOptions,
    ),
    outcomeAssistEnabled: isAssistFeatureEnabled(
      parentEnabled,
      config?.outcomeAssistOptionId,
      config,
      storedOptions,
    ),
    inlineRollEnabled: isAssistFeatureEnabled(
      parentEnabled,
      config?.inlineRollOptionId,
      config,
      storedOptions,
    ),
    computedExtrasEnabled: isAssistFeatureEnabled(
      parentEnabled,
      config?.computedExtrasOptionId,
      config,
      storedOptions,
    ),
    anyEnabled,
    isOptionEnabled,
  };
}
