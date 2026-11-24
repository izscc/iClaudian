import { getRuntimeEnvironmentVariables } from '../../core/providers/providerEnvironment';
import type { ProviderUIOption } from '../../core/providers/types';
import { getDefaultCodexModel } from './models';
import { getCodexProviderSettings } from './settings';
import {
  DEFAULT_CODEX_MODEL_SET,
  DEFAULT_CODEX_MODELS,
  DEFAULT_CODEX_PRIMARY_MODEL,
  formatCodexModelLabel,
} from './types/models';

function createCustomCodexModelOption(modelId: string, description: string): ProviderUIOption {
  return {
    value: modelId,
    label: formatCodexModelLabel(modelId),
    description,
  };
}

function getConfiguredEnvModel(settings: Record<string, unknown>): string | null {
  const modelId = getRuntimeEnvironmentVariables(settings, 'codex').OPENAI_MODEL?.trim();
  return modelId ? modelId : null;
}

export function getConfiguredEnvCustomModel(settings: Record<string, unknown>): string | null {
  const modelId = getConfiguredEnvModel(settings);
  const discoveredModels = getCodexProviderSettings(settings).discoveredModels;
  const isKnownModel = DEFAULT_CODEX_MODEL_SET.has(modelId ?? '')
    || discoveredModels.some(model => model.model === modelId);
  return modelId && !isKnownModel ? modelId : null;
}

export function parseConfiguredCustomModelIds(value: string): string[] {
  const modelIds: string[] = [];
  const seen = new Set<string>();

  for (const line of value.split(/\r?\n/)) {
    const modelId = line.trim();
    if (!modelId || seen.has(modelId)) {
      continue;
    }

    seen.add(modelId);
    modelIds.push(modelId);
  }

  return modelIds;
}

export function getCodexModelOptions(settings: Record<string, unknown>): ProviderUIOption[] {
  const codexSettings = getCodexProviderSettings(settings);
  const discovered = new Map(codexSettings.discoveredModels
    .filter(model => /^gpt-6\.[12]-/.test(model.model))
    .map(model => [model.model, model]));
  const models: ProviderUIOption[] = DEFAULT_CODEX_MODELS.map(option => {
    const native = discovered.get(option.value);
    discovered.delete(option.value);
    return native ? { value: native.model, label: formatCodexModelLabel(native.model), description: native.description } : option;
  });
  for (const model of discovered.values()) models.push({
    value: model.model, label: formatCodexModelLabel(model.model), description: model.description,
  });
  const seenValues = new Set(models.map(model => model.value));

  const envModel = getConfiguredEnvCustomModel(settings);
  if (envModel) {
    seenValues.add(envModel);
    models.unshift(createCustomCodexModelOption(envModel, 'Custom (env)'));
  }

  for (const modelId of parseConfiguredCustomModelIds(codexSettings.customModels)) {
    if (seenValues.has(modelId)) {
      continue;
    }

    seenValues.add(modelId);
    models.push(createCustomCodexModelOption(modelId, 'Custom model'));
  }

  return models;
}

export function resolveCodexModelSelection(
  settings: Record<string, unknown>,
  currentModel: string,
): string | null {
  const envModel = getConfiguredEnvModel(settings);
  if (envModel) {
    return envModel;
  }

  const modelOptions = getCodexModelOptions(settings);
  if (currentModel && modelOptions.some(option => option.value === currentModel)) {
    return currentModel;
  }

  return getDefaultCodexModel(getCodexProviderSettings(settings).discoveredModels.filter(model => /^gpt-6\.[12]-/.test(model.model)))?.model
    ?? modelOptions[0]?.value
    ?? DEFAULT_CODEX_PRIMARY_MODEL;
}
