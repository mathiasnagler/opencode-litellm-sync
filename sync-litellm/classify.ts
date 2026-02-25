// Classifies a LiteLLM model into a provider bucket based on its prefix.
// Pure function with no side effects or dependencies.

import type { BucketInfo } from "./types"

const BUCKETS: Record<string, Omit<BucketInfo, "key">> = {
  anthropic: {
    npm: "@ai-sdk/anthropic",
    displayName: "LiteLLM (Anthropic)",
    baseURLSuffix: "/anthropic",
  },
  openai: {
    npm: "@ai-sdk/openai",
    displayName: "LiteLLM (OpenAI)",
    baseURLSuffix: "/v1",
  },
}

const FALLBACK_BUCKET: Omit<BucketInfo, "key"> = {
  npm: "@ai-sdk/openai-compatible",
  displayName: "LiteLLM (Other)",
  baseURLSuffix: "/v1",
}

/**
 * Classify a model by inspecting its `litellm_params.model` prefix.
 *
 * - `anthropic/*` → litellm-anthropic (@ai-sdk/anthropic)
 * - `openai/*`    → litellm-openai   (@ai-sdk/openai)
 * - anything else → litellm-other    (@ai-sdk/openai-compatible)
 */
export function classifyModel(litellmModel: string): BucketInfo {
  const slashIndex = litellmModel.indexOf("/")
  const prefix = slashIndex !== -1 ? litellmModel.slice(0, slashIndex) : ""

  const match = BUCKETS[prefix]
  if (match) {
    return { key: `litellm-${prefix}`, ...match }
  }

  return { key: "litellm-other", ...FALLBACK_BUCKET }
}
