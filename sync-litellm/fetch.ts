// Fetches model information from the LiteLLM proxy API.
// Handles endpoint fallback between /v1/model/info and /model/info.

import type { LiteLLMModelEntry, LiteLLMModelInfoResponse } from "./types"

/**
 * Fetch model info from LiteLLM, trying the /v1 endpoint first
 * and falling back to the non-prefixed endpoint.
 *
 * @throws If both endpoints fail.
 */
export async function fetchModelInfo(
  baseUrl: string,
  apiKey: string,
): Promise<LiteLLMModelEntry[]> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "")
  const endpoints = [
    `${normalizedUrl}/v1/model/info`,
    `${normalizedUrl}/model/info`,
  ]

  let lastError: unknown

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${apiKey}` },
      })

      if (!response.ok) {
        lastError = new Error(
          `${endpoint} returned ${response.status} ${response.statusText}`,
        )
        continue
      }

      const body = (await response.json()) as LiteLLMModelInfoResponse

      if (!Array.isArray(body.data)) {
        lastError = new Error(`${endpoint} returned unexpected shape (no data array)`)
        continue
      }

      return body.data
    } catch (err) {
      lastError = err
    }
  }

  throw new Error(
    `Failed to fetch model info from LiteLLM at ${normalizedUrl}: ${lastError}`,
  )
}
