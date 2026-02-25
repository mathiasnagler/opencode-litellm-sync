// @version 1.0.0
// OpenCode plugin that syncs models from a LiteLLM proxy into the runtime config.
// Routes each model through the correct AI SDK package based on its provider prefix.

import type { Plugin } from "@opencode-ai/plugin"
import type { ProviderConfig } from "./types"
import { fetchModelInfo } from "./fetch"
import { buildProviders } from "./providers"

const SERVICE = "litellm-sync"
const LITELLM_PREFIX = "litellm-"

type LogLevel = "debug" | "info" | "warn" | "error"

async function log(
  client: Parameters<Plugin>[0]["client"],
  level: LogLevel,
  message: string,
) {
  try {
    await client.app.log({ body: { service: SERVICE, level, message } })
  } catch {
    // Logging failure should never crash the plugin
  }
}

async function showToast(
  client: Parameters<Plugin>[0]["client"],
  message: string,
  variant: "success" | "warning" | "error",
) {
  setTimeout(async () => {
    try {
      await (client.tui as any).showToast({
        body: { title: "LiteLLM Sync", message, variant },
      })
    } catch {
      // TUI may not be available in headless mode
    }
  }, 7000)
}

function countModels(providers: Record<string, ProviderConfig>): number {
  return Object.values(providers).reduce(
    (sum, p) => sum + Object.keys(p.models).length,
    0,
  )
}

export const SyncLiteLLM: Plugin = async ({ client }) => {
  const litellmUrl = process.env.LITELLM_URL ?? "http://localhost:4000"
  const apiKey = process.env.LITELLM_API_KEY

  if (!apiKey) {
    await log(client, "warn", "LITELLM_API_KEY is not set, skipping model sync")
    return {}
  }

  let providers: Record<string, ProviderConfig>

  try {
    const models = await fetchModelInfo(litellmUrl, apiKey)
    providers = buildProviders(models, litellmUrl)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await log(client, "warn", `Could not fetch models from LiteLLM: ${message}`)
    showToast(client, "Could not reach LiteLLM proxy", "warning")
    return {}
  }

  const modelCount = countModels(providers)
  const providerCount = Object.keys(providers).length

  if (modelCount === 0) {
    await log(client, "info", "LiteLLM returned no models")
    return {}
  }

  await log(
    client,
    "info",
    `Fetched ${modelCount} model(s) across ${providerCount} provider(s) from LiteLLM`,
  )
  showToast(client, `Synced ${modelCount} model(s) from LiteLLM`, "success")

  return {
    config: async (config: any) => {
      config.provider ??= {}

      // Capture existing litellm-* providers before deleting so user overrides survive
      const previousProviders: Record<string, ProviderConfig> = {}
      for (const key of Object.keys(config.provider)) {
        if (key.startsWith(LITELLM_PREFIX)) {
          previousProviders[key] = config.provider[key]
          delete config.provider[key]
        }
      }

      // Inject providers, merging with any user overrides from opencode.json
      for (const [key, provider] of Object.entries(providers)) {
        const existing = previousProviders[key]

        config.provider[key] = {
          ...provider,
          models: Object.fromEntries(
            Object.entries(provider.models).map(([modelKey, pluginDefaults]) => {
              const userOverrides = existing?.models?.[modelKey] ?? {}
              return [modelKey, { ...pluginDefaults, ...userOverrides }]
            }),
          ),
        }
      }
    },
  }
}
