# opencode-litellm-sync

An OpenCode plugin that automatically syncs models from a LiteLLM proxy and routes each one through the correct AI SDK package.

## The Problem

When using LiteLLM as a unified gateway in front of multiple providers, OpenCode users have to:

1. Manually list every model in their `opencode.json`
2. Update the config every time they add or remove a model in LiteLLM
3. Figure out which `@ai-sdk/*` npm package to use for each model
4. Lose reasoning/thinking parameter support if they use the wrong SDK package

This plugin eliminates all of that.

## How It Works

On every OpenCode startup, the plugin:

1. Fetches model info from the LiteLLM `/v1/model/info` endpoint
2. Classifies each model by inspecting the `litellm_params.model` prefix
3. Injects the models into OpenCode's runtime config via the `config` hook, routing each through the correct AI SDK package

No files are written to disk. Models are injected in-memory at startup, and any user overrides in `opencode.json` are preserved.

## Quick Start

### 1. Install the plugin

```bash
curl -fsSL https://raw.githubusercontent.com/mathiasnagler/opencode-litellm-sync/main/install.sh | bash
```

### 2. Set your environment variables

```bash
export LITELLM_API_KEY="sk-..."
# Optional: defaults to http://localhost:4000
export LITELLM_URL="http://localhost:4000"
```

Add these to your shell profile (`.bashrc`, `.zshrc`, etc.) so they persist.

### 3. Restart OpenCode

The plugin syncs models automatically on startup. You should see a toast notification confirming how many models were synced.

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `LITELLM_API_KEY` | Yes | - | Your LiteLLM API key |
| `LITELLM_URL` | No | `http://localhost:4000` | Base URL of your LiteLLM proxy |

The plugin uses `{env:LITELLM_API_KEY}` in the generated provider config, so OpenCode automatically picks up the key from your environment. No need to run `/connect` for each provider.

## Customizing Models

The plugin sets sensible defaults for each model (name and token limits from LiteLLM). If you want to customize individual models — for example, enabling temperature control or marking a model as supporting reasoning — add overrides in your `opencode.json`.

User overrides take precedence over plugin defaults and survive across restarts.

### Example: Enable temperature for a model

If LiteLLM has a model `home/qwen-3.5-35b` (which lands in the `litellm-other` bucket because the `home/` prefix is neither `anthropic/` nor `openai/`), and its `model_name` is `qwen-3.5-35b`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "litellm-other": {
      "models": {
        "qwen-3.5-35b": {
          "temperature": true
        }
      }
    }
  }
}
```

### Example: Enable reasoning for a Claude model

```json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "litellm-anthropic": {
      "models": {
        "claude-opus-4-6": {
          "reasoning": true
        }
      }
    }
  }
}
```

### Finding the right bucket and model key

The bucket key depends on the `litellm_params.model` prefix in your LiteLLM config (see the classification table below). The model key is the `model_name` from LiteLLM — typically the alias you defined in your LiteLLM config.

## How Models Are Classified

Classification is based on the `litellm_params.model` field from the LiteLLM `/v1/model/info` response, not the `model_name` alias.

| `litellm_params.model` prefix | Provider key | SDK package | baseURL |
|---|---|---|---|
| `anthropic/` | `litellm-anthropic` | `@ai-sdk/anthropic` | `{LITELLM_URL}/anthropic` |
| `openai/` | `litellm-openai` | `@ai-sdk/openai` | `{LITELLM_URL}/v1` |
| anything else | `litellm-other` | `@ai-sdk/openai-compatible` | `{LITELLM_URL}/v1` |

### Why this matters for reasoning

- `@ai-sdk/anthropic` natively supports the `thinking` parameter, including `{ type: "adaptive" }` for models like Claude Opus 4.6. Using `@ai-sdk/openai-compatible` instead causes thinking parameters to be silently dropped.
- `@ai-sdk/openai` natively supports `reasoningEffort` for OpenAI reasoning models, which is also lost with the generic adapter.
- LiteLLM's `/anthropic` passthrough endpoint preserves the native Anthropic Messages API format, so parameters flow through correctly end-to-end.

Models like `openai/minimax-m2.5` where LiteLLM uses the `openai/` prefix for OpenAI-compatible routing will land in the `litellm-openai` bucket. This is intentional — the `@ai-sdk/openai` package handles the standard OpenAI chat completions format.

## Uninstalling

```bash
curl -fsSL https://raw.githubusercontent.com/mathiasnagler/opencode-litellm-sync/main/install.sh | bash -s -- --uninstall
```

This removes the plugin directory from `~/.config/opencode/plugin/sync-litellm/`.

## Limitations

- **Startup-only sync.** Models are fetched once when OpenCode starts. If you add or remove models in LiteLLM, restart OpenCode to pick up the changes.
- **No interactive configuration.** To customize model parameters (temperature, reasoning, etc.), edit your `opencode.json` manually. See the "Customizing Models" section above.
- **Provider key stability.** The plugin always uses the keys `litellm-anthropic`, `litellm-openai`, and `litellm-other`. If you reference these keys in other tooling, they will remain stable.

## License

MIT
