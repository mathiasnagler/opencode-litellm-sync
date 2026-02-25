// Builds OpenCode provider configurations from LiteLLM model entries.
// Groups models into provider buckets and constructs the config shape.

import type { LiteLLMModelEntry, ModelConfig, ProviderConfig } from "./types"
import { classifyModel } from "./classify"

/**
 * Build OpenCode provider configs from LiteLLM model entries.
 *
 * Models are classified by their `litellm_params.model` prefix and grouped
 * into provider buckets. Empty buckets are omitted from the result.
 */
export function buildProviders(
  models: LiteLLMModelEntry[],
  litellmUrl: string,
): Record<string, ProviderConfig> {
  const normalizedUrl = litellmUrl.replace(/\/+$/, "")

  const buckets = new Map<
    string,
    { npm: string; displayName: string; baseURLSuffix: string; models: Record<string, ModelConfig> }
  >()

  for (const entry of models) {
    const litellmModel = entry.litellm_params?.model
    if (!litellmModel) continue

    const bucket = classifyModel(litellmModel)
    if (!buckets.has(bucket.key)) {
      buckets.set(bucket.key, {
        npm: bucket.npm,
        displayName: bucket.displayName,
        baseURLSuffix: bucket.baseURLSuffix,
        models: {},
      })
    }

    const modelConfig: ModelConfig = {
      name: entry.model_name,
    }

    const maxInput = entry.model_info?.max_input_tokens
    const maxOutput = entry.model_info?.max_output_tokens
    if (maxInput && maxOutput) {
      modelConfig.limit = { context: maxInput, output: maxOutput }
    }

    buckets.get(bucket.key)!.models[entry.model_name] = modelConfig
  }

  const providers: Record<string, ProviderConfig> = {}
  for (const [key, data] of buckets) {
    providers[key] = {
      npm: data.npm,
      name: data.displayName,
      options: {
        baseURL: `${normalizedUrl}${data.baseURLSuffix}`,
        apiKey: "{env:LITELLM_API_KEY}",
      },
      models: data.models,
    }
  }

  return providers
}
