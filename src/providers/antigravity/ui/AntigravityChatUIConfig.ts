import type {
  ProviderChatUIConfig,
  ProviderIconSvg,
  ProviderPermissionModeToggleConfig,
  ProviderUIOption,
} from '../../../core/providers/types';
import {
  ANTIGRAVITY_FALLBACK_MODELS,
  ANTIGRAVITY_MODEL_PREFIX,
  ANTIGRAVITY_SYNTHETIC_MODEL_ID,
  decodeAntigravityModelId,
  encodeAntigravityModelId,
  getAntigravityEfforts,
  getAntigravityModelFamily,
  isAntigravityModelSelectionId,
  isLegacyAntigravityModel,
} from '../models';
import { antigravityApprovalModeToPermissionMode, permissionModeToAntigravityApprovalMode } from '../modes';
import { getAntigravityProviderSettings, updateAntigravityProviderSettings } from '../settings';

const ANTIGRAVITY_ICON: ProviderIconSvg = {
  viewBox: '0 0 24 24',
  path: 'M12 2l1.95 6.05L20 10l-6.05 1.95L12 18l-1.95-6.05L4 10l6.05-1.95L12 2zm6 10l.9 2.1L21 15l-2.1.9L18 18l-.9-2.1L15 15l2.1-.9L18 12zM6 14l1.05 2.95L10 18l-2.95 1.05L6 22l-1.05-2.95L2 18l2.95-1.05L6 14z',
};

const DEFAULT_CONTEXT_WINDOW = 1_000_000;
const ANTIGRAVITY_PERMISSION_MODE_TOGGLE: ProviderPermissionModeToggleConfig = {
  inactiveValue: 'normal',
  inactiveLabel: 'Safe',
  activeValue: 'yolo',
  activeLabel: 'YOLO',
  planValue: 'plan',
  planLabel: 'Plan',
};

export const antigravityChatUIConfig: ProviderChatUIConfig = {
  getModelOptions(settings): ProviderUIOption[] {
    const { discoveredModels, visibleModels } = getAntigravityProviderSettings(settings);
    const discovered = new Map(discoveredModels.map(model => [model.rawId, model]));
    const currentCatalog = discoveredModels.filter(model => !isLegacyAntigravityModel(model.rawId));
    const candidates = visibleModels.length > 0
      ? visibleModels.map(rawId => discovered.get(rawId) ?? { rawId, label: rawId })
      : currentCatalog.length > 0 ? currentCatalog : ANTIGRAVITY_FALLBACK_MODELS;

    const families = new Map<string, ProviderUIOption>();
    for (const model of candidates) {
      const { rawId, label } = model;
      const family = getAntigravityEfforts(rawId).length ? getAntigravityModelFamily(rawId) : rawId;
      const value = encodeAntigravityModelId(family);
      if (!families.has(value)) families.set(value, {
        value,
        label: label.replace(/\s*\((?:Low|Medium|High|XHigh|Max)\)$/i, ''),
        ...('description' in model && model.description ? { description: model.description } : {}),
      });
    }
    return [...families.values()];
  },

  getUnlistedModelDisplay(model) {
    const rawId = decodeAntigravityModelId(model);
    if (!rawId || !isLegacyAntigravityModel(rawId)) return undefined;
    return {
      label: `${rawId} · Choose model`,
      description: 'Your saved model is not in the current picker. Choose an available model or check agy /model.',
    };
  },

  ownsModel(model: string): boolean { return isAntigravityModelSelectionId(model); },
  isAdaptiveReasoningModel(): boolean { return true; },
  getReasoningOptions(model: string): ProviderUIOption[] {
    return getAntigravityEfforts(decodeAntigravityModelId(model) ?? '').map(value => ({
      value, label: value === 'xhigh' ? 'XHigh' : value.charAt(0).toUpperCase() + value.slice(1),
    }));
  },
  getDefaultReasoningValue(model: string): string {
    return /-(low|medium|high|xhigh|max)$/.exec(model)?.[1] ?? 'high';
  },
  getContextWindowSize(model: string, customLimits?: Record<string, number>): number {
    return customLimits?.[model] ?? DEFAULT_CONTEXT_WINDOW;
  },
  isDefaultModel(model: string): boolean { return model === ANTIGRAVITY_SYNTHETIC_MODEL_ID || model.startsWith(ANTIGRAVITY_MODEL_PREFIX); },
  applyModelDefaults(model: string, settings: unknown): void {
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return;
    const settingsBag = settings as Record<string, unknown>;
    if (isAntigravityModelSelectionId(model)) {
      settingsBag.model = this.normalizeModelVariant(model, settingsBag);
      const efforts = getAntigravityEfforts(decodeAntigravityModelId(model) ?? '');
      if (!efforts.includes(String(settingsBag.effortLevel))) settingsBag.effortLevel = this.getDefaultReasoningValue(model, settingsBag);
    }
  },
  normalizeModelVariant(model: string): string {
    const raw = decodeAntigravityModelId(model);
    return raw && getAntigravityEfforts(raw).length ? encodeAntigravityModelId(getAntigravityModelFamily(raw)) : model;
  },
  getCustomModelIds(): Set<string> { return new Set(); },
  getPermissionModeToggle(): ProviderPermissionModeToggleConfig { return ANTIGRAVITY_PERMISSION_MODE_TOGGLE; },
  resolvePermissionMode(settings: Record<string, unknown>): string | null {
    return antigravityApprovalModeToPermissionMode(getAntigravityProviderSettings(settings).selectedApprovalMode);
  },
  applyPermissionMode(value: string, settings: unknown): void {
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return;
    const settingsBag = settings as Record<string, unknown>;
    settingsBag.permissionMode = value;
    updateAntigravityProviderSettings(settingsBag, { selectedApprovalMode: permissionModeToAntigravityApprovalMode(value) });
  },
  getProviderIcon() { return ANTIGRAVITY_ICON; },
};

export function normalizeAntigravityModelSelection(model: string): string | null {
  if (model === ANTIGRAVITY_SYNTHETIC_MODEL_ID) return null;
  return decodeAntigravityModelId(model);
}
