import { createAntigravityWorkspaceServices } from '@/providers/antigravity/app/AntigravityWorkspaceServices';
import { antigravitySettingsReconciler } from '@/providers/antigravity/env/AntigravitySettingsReconciler';
import {
  decodeAntigravityModelId,
  encodeAntigravityModelId,
} from '@/providers/antigravity/models';
import { getAntigravityProviderSettings, normalizeAntigravityVisibleModels, updateAntigravityProviderSettings } from '@/providers/antigravity/settings';
import { antigravityChatUIConfig } from '@/providers/antigravity/ui/AntigravityChatUIConfig';

describe('Antigravity model aliases', () => {
  it('offers the current CLI families offline, with Hydrogen first', () => {
    expect(antigravityChatUIConfig.getModelOptions({}).map(option => option.label)).toEqual([
      'Gemini 4 Hydrogen',
      'Gemini 4 Neon',
      'Gemini 4 Carbon',
      'Orchestrator',
      'Claude Opus 5.5',
      'Claude Sonnet 5.5',
    ]);
    expect(antigravityChatUIConfig.getReasoningOptions('antigravity:gemini-pro-orchestrator-neon', {})).toEqual([]);
    expect(antigravityChatUIConfig.getReasoningOptions('antigravity:gemini-4-hydrogen', {}).map(option => option.value))
      .toEqual(['low', 'medium', 'high', 'xhigh']);
  });

  const legacy = ['gemini-4-argon-medium', 'gemini-3.8-flash-high', 'gemini-3.7-flash-medium',
    'gemini-3.6-flash-medium', 'gemini-3.1-pro-high', 'claude-opus-4-6-thinking', 'gpt-oss-120b-medium'];
  function modelSettings(rawIds: string[], visibleModels?: string[]) {
    return { providerConfigs: { antigravity: {
      discoveredModels: rawIds.map(rawId => ({ rawId, label: rawId })),
      visibleModels,
    } } };
  }

  it('does not reintroduce unavailable defaults when the CLI catalog has current entries', () => {
    const settings = modelSettings([...legacy, 'gemini-4-hydrogen-medium',
      'gemini-4-hydrogen-xhigh', 'account-model', 'gemini-pro-orchestrator']);
    expect(antigravityChatUIConfig.getModelOptions(settings).map(option => option.value)).toEqual([
      'antigravity:gemini-4-hydrogen',
      'antigravity:account-model',
      'antigravity:gemini-pro-orchestrator',
    ]);
  });

  it('falls back when the cached catalog contains only legacy models', () => {
    expect(antigravityChatUIConfig.getModelOptions(modelSettings(legacy))).toEqual(antigravityChatUIConfig.getModelOptions({}));
  });

  it('preserves an explicit list, including older models still available to the account', () => {
    const settings = modelSettings(['gemini-4-hydrogen-high'], ['gemini-4-argon-medium', 'account-model']);
    expect(antigravityChatUIConfig.getModelOptions(settings).map(option => option.value)).toEqual([
      'antigravity:gemini-4-argon',
      'antigravity:account-model',
    ]);
  });

  it('shows the old model and a reselection hint without editing saved settings', () => {
    const settings = { model: 'antigravity:gemini-4-argon-medium' };
    expect(antigravityChatUIConfig.getUnlistedModelDisplay?.(settings.model)?.label).toContain('Choose model');
    expect(antigravityChatUIConfig.getModelOptions(settings).some(option => option.value.includes('argon'))).toBe(false);
    expect(settings.model).toBe('antigravity:gemini-4-argon-medium');
  });

  it('normalizes legacy saved selections without changing the chosen model', () => {
    const settings: Record<string, unknown> = {
      model: 'antigravity:Gemini 3.5 Flash (Medium)',
      savedProviderModel: { antigravity: 'antigravity:Gemini 3.5 Flash (Medium)' },
      titleGenerationModel: 'antigravity:Gemini 3.5 Flash (Medium)',
    };

    expect(antigravitySettingsReconciler.normalizeModelVariantSettings(settings)).toBe(true);
    expect(settings.model).toBe('antigravity:gemini-3.5-flash-medium');
    expect(settings.savedProviderModel).toEqual({ antigravity: 'antigravity:gemini-3.5-flash-medium' });
    expect(settings.titleGenerationModel).toBe('antigravity:gemini-3.5-flash-medium');
  });

  it('prewarms blank Antigravity tabs by default', () => {
    expect((getAntigravityProviderSettings({}) as any).enableBlankTabPrewarm).toBe(true);
  });

  it('lets users disable Antigravity blank-tab prewarm', async () => {
    const settings: Record<string, unknown> = {};
    updateAntigravityProviderSettings(settings, { enableBlankTabPrewarm: false });
    const services = await createAntigravityWorkspaceServices();

    expect(services.tabWarmupPolicy?.resolveMode({
      conversation: null,
      externalContextPaths: [],
      plugin: { settings } as any,
      runtime: null,
      tab: {
        conversationId: null,
        draftModel: 'antigravity:gemini-3.6-flash-medium',
        lifecycleState: 'blank',
        providerId: 'antigravity',
      },
    })).toBe('none');
  });

  it('normalizes legacy display labels to the canonical CLI model IDs', () => {
    expect(encodeAntigravityModelId('Gemini 3.8 Flash (Medium)')).toBe('antigravity:gemini-3.8-flash-medium');
    expect(encodeAntigravityModelId('Gemini 3.7 Flash (Medium)')).toBe('antigravity:gemini-3.7-flash-medium');
    expect(decodeAntigravityModelId('antigravity:Gemini 3.5 Flash (Low)')).toBe('gemini-3.5-flash-low');
    expect(normalizeAntigravityVisibleModels(['Gemini 3.5 Flash (High)'])).toEqual(['gemini-3.5-flash-high']);
  });

  it('maps internal Antigravity runtime model identifiers to visible CLI model labels', () => {
    expect(decodeAntigravityModelId('antigravity:gemini-3-flash-agent')).toBe('gemini-3.5-flash-high');
    expect(decodeAntigravityModelId('antigravity:claude-sonnet-4-6@default')).toBe('claude-sonnet-4-6');
    expect(decodeAntigravityModelId('antigravity:openai/gpt-oss-120b-maas')).toBe('gpt-oss-120b-medium');
  });
});
