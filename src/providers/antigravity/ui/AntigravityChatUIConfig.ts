import type {
  ProviderChatUIConfig,
  ProviderIconSvg,
  ProviderPermissionModeToggleConfig,
  ProviderUIOption,
} from '../../../core/providers/types';
import { ANTIGRAVITY_FALLBACK_MODELS, ANTIGRAVITY_MODEL_PREFIX, ANTIGRAVITY_SYNTHETIC_MODEL_ID, decodeAntigravityModelId, encodeAntigravityModelId, getAntigravityEfforts,getAntigravityModelFamily, isAntigravityModelSelectionId } from '../models';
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

const FALLBACK_MODELS: ProviderUIOption[] = [
  ...ANTIGRAVITY_FALLBACK_MODELS.map(model => ({
    value: encodeAntigravityModelId(model.rawId),
    label: model.label,
    ...(model.description ? { description: model.description } : {}),
  })),
];
const HIDDEN_DEFAULT_MODEL_VALUES = new Set([
  'gemini-3.8-flash-low',
  'gemini-3.6-flash-medium',
  'gemini-3.6-flash-high',
  'gemini-3.6-flash-low',
  'gemini-3.5-flash-medium',
  'gemini-3.5-flash-high',
  'gemini-3.5-flash-low',
  'gemini-3.1-pro-low',
  'claude-sonnet-4-6',
  'gpt-oss-120b-medium',
].map(encodeAntigravityModelId));

export const antigravityChatUIConfig: ProviderChatUIConfig = {
  getModelOptions(settings): ProviderUIOption[] {
    const antigravitySettings = getAntigravityProviderSettings(settings);
    const discovered = new Map(antigravitySettings.discoveredModels.map((model) => [model.rawId, model]));
    const visible = antigravitySettings.visibleModels.length > 0
      ? antigravitySettings.visibleModels
      : antigravitySettings.discoveredModels.map((model) => model.rawId);
    const options = visible.flatMap((rawId): ProviderUIOption[] => {
      const model = discovered.get(rawId);
      return [{
        value: encodeAntigravityModelId(rawId),
        label: model?.label ?? rawId,
        ...(model?.description ? { description: model.description } : {}),
      }];
    });
    const candidates = antigravitySettings.visibleModels.length > 0
      ? options : [...FALLBACK_MODELS, ...options.filter(model => !HIDDEN_DEFAULT_MODEL_VALUES.has(model.value))];
    const families = new Map<string, ProviderUIOption>();
    for (const option of candidates) {
      const raw = decodeAntigravityModelId(option.value) ?? '';
      const family = getAntigravityEfforts(raw).length ? getAntigravityModelFamily(raw) : raw;
      const value = encodeAntigravityModelId(family);
      if (!families.has(value)) families.set(value, {
        ...option,
        value,
        label: option.label.replace(/\s*\((?:Low|Medium|High|XHigh|Max)\)$/i, ''),
      });
    }
    return [...families.values()];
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
