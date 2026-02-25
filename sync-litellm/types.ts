// Type definitions for LiteLLM API responses and OpenCode provider configuration.
// Shared across all plugin modules.

/** Single model entry from the LiteLLM /v1/model/info endpoint. */
export interface LiteLLMModelEntry {
  model_name: string
  litellm_params: {
    model: string
    api_base?: string
    api_key?: string
  }
  model_info: {
    max_input_tokens?: number | null
    max_output_tokens?: number | null
    input_cost_per_token?: number | null
    output_cost_per_token?: number | null
  }
}

/** Response shape from the LiteLLM /v1/model/info endpoint. */
export interface LiteLLMModelInfoResponse {
  data: LiteLLMModelEntry[]
}

/** Result of classifying a model by its LiteLLM provider prefix. */
export interface BucketInfo {
  key: string
  npm: string
  displayName: string
  baseURLSuffix: string
}

/** OpenCode model configuration within a provider. */
export interface ModelConfig {
  name: string
  limit?: {
    context: number
    output: number
  }
  [key: string]: unknown
}

/** OpenCode provider configuration. */
export interface ProviderConfig {
  npm: string
  name: string
  options: {
    baseURL: string
    apiKey: string
  }
  models: Record<string, ModelConfig>
}
