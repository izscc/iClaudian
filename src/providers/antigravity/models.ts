export const ANTIGRAVITY_SYNTHETIC_MODEL_ID = 'antigravity';
export const ANTIGRAVITY_MODEL_PREFIX = 'antigravity:';

/**
 * Fallback models for Antigravity provider.
 * These match the list seen in the agy CLI model switcher.
 */
export const ANTIGRAVITY_FALLBACK_MODELS = [
  { rawId: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)', description: 'Antigravity Gemini 4 Neon (High)' },
  { rawId: 'gemini-4-neon-xhigh', label: 'Gemini 4 Neon (XHigh)', description: 'Antigravity Gemini 4 Neon (XHigh)' },
  { rawId: 'gemini-4-carbon-high', label: 'Gemini 4 Carbon (High)', description: 'Antigravity Gemini 4 Carbon (High)' },
  { rawId: 'gemini-4-argon-medium', label: 'Gemini 4 Argon (Medium)', description: 'Antigravity Gemini 4 Argon (Medium)' },
  { rawId: 'gemini-4-hydrogen-high', label: 'Gemini 4 Hydrogen (High)', description: 'Antigravity Gemini 4 Hydrogen (High)' },
  { rawId: 'gemini-3.8-flash-medium', label: 'Gemini 3.8 Flash (Medium)', description: 'Antigravity Gemini 3.8 Flash (Medium)' },
  { rawId: 'gemini-3.8-flash-high', label: 'Gemini 3.8 Flash (High)', description: 'Antigravity Gemini 3.8 Flash (High)' },
  { rawId: 'claude-opus-5-5-high', label: 'Claude Opus 5.5 (High)', description: 'Antigravity Claude Opus 5.5 (High)' },
  { rawId: 'claude-sonnet-5-5-high', label: 'Claude Sonnet 5.5 (High)', description: 'Antigravity Claude Sonnet 5.5 (High)' },
] as const;

const ANTIGRAVITY_MODEL_ALIASES = new Map<string, string>([
  ['gemini 3.8 flash (medium)', 'gemini-3.8-flash-medium'],
  ['gemini 3.8 flash (high)', 'gemini-3.8-flash-high'],
  ['gemini 3.8 flash (low)', 'gemini-3.8-flash-low'],
  ['gemini-3.8-flash', 'gemini-3.8-flash-medium'],
  ['gemini 3.7 flash (medium)', 'gemini-3.8-flash-medium'],
  ['gemini 3.7 flash (high)', 'gemini-3.8-flash-high'],
  ['gemini 3.7 flash (low)', 'gemini-3.8-flash-low'],
  ['gemini-3.7-flash-medium', 'gemini-3.8-flash-medium'],
  ['gemini-3.7-flash-high', 'gemini-3.8-flash-high'],
  ['gemini-3.7-flash-low', 'gemini-3.8-flash-low'],
  ['gemini-3.7-flash', 'gemini-3.8-flash-medium'],
  ['gemini 3.6 flash (medium)', 'gemini-3.6-flash-medium'],
  ['gemini 3.6 flash (high)', 'gemini-3.6-flash-high'],
  ['gemini 3.6 flash (low)', 'gemini-3.6-flash-low'],
  ['gemini-3.6-flash', 'gemini-3.6-flash-medium'],
  ['gemini 3.5 flash (medium)', 'gemini-3.5-flash-medium'],
  ['gemini 3.5 flash (high)', 'gemini-3.5-flash-high'],
  ['gemini 3.5 flash (low)', 'gemini-3.5-flash-low'],
  ['gemini-3.5-flash', 'gemini-3.5-flash-medium'],
  ['gemini 3.1 pro (high)', 'gemini-3.1-pro-high'],
  ['gemini 3.1 pro (low)', 'gemini-3.1-pro-low'],
  ['claude sonnet 4.6 (thinking)', 'claude-sonnet-4-6'],
  ['claude opus 4.6 (thinking)', 'claude-opus-4-6-thinking'],
  ['gpt-oss 120b (medium)', 'gpt-oss-120b-medium'],
  ['gemini-3-flash-agent', 'gemini-3.5-flash-high'],
  ['claude-sonnet-4-6@default', 'claude-sonnet-4-6'],
  ['claude-opus-4-6@default', 'claude-opus-4-6-thinking'],
  ['openai/gpt-oss-120b-maas', 'gpt-oss-120b-medium'],
]);

export function normalizeAntigravityRawModelId(rawId: string): string {
  const trimmed = rawId.trim();
  return ANTIGRAVITY_MODEL_ALIASES.get(trimmed.toLowerCase()) ?? trimmed;
}

export function encodeAntigravityModelId(rawId: string): string {
  const normalized = normalizeAntigravityRawModelId(rawId);
  return normalized ? `${ANTIGRAVITY_MODEL_PREFIX}${normalized}` : ANTIGRAVITY_SYNTHETIC_MODEL_ID;
}

export function decodeAntigravityModelId(model: string): string | null {
  if (model === ANTIGRAVITY_SYNTHETIC_MODEL_ID) return null;
  return model.startsWith(ANTIGRAVITY_MODEL_PREFIX)
    ? normalizeAntigravityRawModelId(model.slice(ANTIGRAVITY_MODEL_PREFIX.length))
    : null;
}

export function isAntigravityModelSelectionId(model: string): boolean {
  return model === ANTIGRAVITY_SYNTHETIC_MODEL_ID || model.startsWith(ANTIGRAVITY_MODEL_PREFIX);
}

/** Model family and supported effort variants, matching the CLI catalog. */
export function getAntigravityModelFamily(rawId: string): string {
  return normalizeAntigravityRawModelId(rawId).replace(/-(?:low|medium|high|xhigh|max)$/, '');
}

export function getAntigravityEfforts(rawId: string): string[] {
  const family = getAntigravityModelFamily(rawId);
  if (/^gemini-4-(?:neon|hydrogen)$/.test(family)) return ['low', 'medium', 'high', 'xhigh'];
  if (/^(?:gemini-(?:4-(?:carbon|argon)|3\.8-flash)|claude-(?:opus|sonnet)-5-5)$/.test(family)) return ['low', 'medium', 'high'];
  return [];
}

export function resolveAntigravityEffortModel(rawId: string, effort: unknown): string {
  const options = getAntigravityEfforts(rawId);
  if (!options.length) return rawId;
  const storedEffort = /-(low|medium|high|xhigh|max)$/.exec(rawId)?.[1];
  const selected = typeof effort === 'string' && options.includes(effort)
    ? effort
    : storedEffort && options.includes(storedEffort) ? storedEffort : 'high';
  return `${getAntigravityModelFamily(rawId)}-${selected}`;
}
