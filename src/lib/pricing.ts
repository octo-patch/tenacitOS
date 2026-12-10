/**
 * OpenClaw Model Pricing
 * Based on OpenRouter and Anthropic pricing as of Feb 2026
 * MiniMax gateway rates refreshed in December 2026.
 * All prices in USD per million tokens
 */

export interface ModelPricing {
  id: string;
  name: string;
  alias?: string;
  inputPricePerMillion: number;
  outputPricePerMillion: number;
  // Cache pricing in USD per million tokens; omit unknown rates.
  cacheReadPricePerMillion?: number | null;
  cacheWritePricePerMillion?: number | null;
  contextWindow: number;
}

export const MODEL_PRICING: ModelPricing[] = [
  // Anthropic models
  {
    id: "anthropic/claude-opus-4-6",
    name: "Opus 4.6",
    alias: "opus",
    inputPricePerMillion: 15.00,
    outputPricePerMillion: 75.00,
    contextWindow: 200000,
  },
  {
    id: "anthropic/claude-sonnet-4-5",
    name: "Sonnet 4.5",
    alias: "sonnet",
    inputPricePerMillion: 3.00,
    outputPricePerMillion: 15.00,
    contextWindow: 200000,
  },
  {
    id: "anthropic/claude-haiku-3-5",
    name: "Haiku 3.5",
    alias: "haiku",
    inputPricePerMillion: 0.80,
    outputPricePerMillion: 4.00,
    contextWindow: 200000,
  },
  // Google Gemini models
  {
    id: "google/gemini-2.5-flash",
    name: "Gemini Flash",
    alias: "gemini-flash",
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.60,
    contextWindow: 1000000,
  },
  {
    id: "google/gemini-2.5-pro",
    name: "Gemini Pro",
    alias: "gemini-pro",
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.00,
    contextWindow: 2000000,
  },
  // X.AI Grok
  {
    id: "x-ai/grok-4-1-fast",
    name: "Grok 4.1 Fast",
    inputPricePerMillion: 2.00,
    outputPricePerMillion: 10.00,
    contextWindow: 128000,
  },
  // MiniMax direct API: https://platform.minimax.io/docs/pricing/overview#models/text
  {
    id: "minimax/MiniMax-M3.1-Flash",
    name: "MiniMax M3.1 Flash",
    alias: "minimax",
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.60,
    cacheReadPricePerMillion: 0.015,
    contextWindow: 1000000,
  },
  {
    id: "minimax/MiniMax-M4",
    name: "MiniMax M4",
    inputPricePerMillion: 0.80,
    outputPricePerMillion: 3.10,
    cacheReadPricePerMillion: 0.05,
    contextWindow: 1000000,
  },
  {
    id: "minimax/MiniMax-M3",
    name: "MiniMax M3",
    // Standard rates for requests with <=512k input tokens. Session totals do
    // not expose per-request context, priority tier, or cache usage, so costs
    // remain estimates; do not infer a request's tier from aggregated tokens.
    inputPricePerMillion: 0.30,
    outputPricePerMillion: 1.20,
    cacheReadPricePerMillion: 0.06,
    contextWindow: 1000000,
  },
  // Published gateway prices are independent of the MiniMax direct API.
  // https://aihubmix.com/model/minimax-m4
  {
    id: "aihubmix/minimax-m4",
    name: "MiniMax M4 (AIHubMix)",
    inputPricePerMillion: 0.88,
    outputPricePerMillion: 3.41,
    cacheReadPricePerMillion: 0.055,
    contextWindow: 1000000,
  },
  // https://openrouter.ai/minimax/minimax-m4
  {
    id: "openrouter/minimax/minimax-m4",
    name: "MiniMax M4 (OpenRouter)",
    inputPricePerMillion: 0.80,
    outputPricePerMillion: 3.10,
    cacheReadPricePerMillion: 0.05,
    contextWindow: 1000000,
  },
];

// Keep historical session IDs and their existing estimates out of the active catalog.
const LEGACY_MODEL_PRICING: ModelPricing[] = [
  {
    id: "minimax/minimax-m2.5",
    name: "MiniMax M2.5",
    inputPricePerMillion: 0.30,
    outputPricePerMillion: 1.10,
    contextWindow: 1000000,
  },
  {
    id: "minimax/MiniMax-M2.7",
    name: "MiniMax M2.7",
    inputPricePerMillion: 0.3,
    outputPricePerMillion: 1.2,
    cacheReadPricePerMillion: 0.06,
    cacheWritePricePerMillion: 0.375,
    contextWindow: 204800,
  },
];

// The AIHubMix OpenClaw plugin uses protocol-specific provider names.
const gatewayM4Ids = new Map([
  ["aihubmix/minimax-m4", "aihubmix/minimax-m4"],
  ["aihubmix-openai/minimax-m4", "aihubmix/minimax-m4"],
  ["aihubmix-anthropic/minimax-m4", "aihubmix/minimax-m4"],
  ["aihubmix-other/minimax-m4", "aihubmix/minimax-m4"],
  ["openrouter/minimax/minimax-m4", "openrouter/minimax/minimax-m4"],
]);

function findPricing(modelId: string): ModelPricing | undefined {
  const id = modelId.toLowerCase().startsWith("minimax")
    ? normalizeModelId(modelId)
    : gatewayM4Ids.get(modelId) ?? modelId;
  return [...MODEL_PRICING, ...LEGACY_MODEL_PRICING].find(
    (model) => model.id === id || model.alias === id
  );
}

/**
 * Calculate cost for a given model and token usage
 */
export function calculateCost(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing = findPricing(modelId);

  if (!pricing) {
    console.warn(`Unknown model: ${modelId}, using default pricing`);
    // Default to Sonnet pricing if unknown
    return (
      (inputTokens / 1_000_000) * 3.0 + (outputTokens / 1_000_000) * 15.0
    );
  }

  const inputCost = (inputTokens / 1_000_000) * pricing.inputPricePerMillion;
  const outputCost = (outputTokens / 1_000_000) * pricing.outputPricePerMillion;

  return inputCost + outputCost;
}

/**
 * Get human-readable model name
 */
export function getModelName(modelId: string): string {
  const pricing = findPricing(modelId);
  return pricing?.name || modelId;
}

/**
 * Normalize model ID (handle aliases and different formats)
 */
export function normalizeModelId(modelId: string, selectedModel?: string): string {
  // OpenClaw status reports the provider-local model and, on newer hosts,
  // the selected provider-qualified reference. Use it when it matches that model.
  const reference = typeof selectedModel === "string" && selectedModel.endsWith(`/${modelId}`)
    ? selectedModel
    : modelId;
  const gateway = gatewayM4Ids.get(reference);
  if (gateway) return gateway;

  // Handle short aliases and OpenClaw format (without provider prefix)
  const aliasMap: Record<string, string> = {
    // Short aliases
    opus: "anthropic/claude-opus-4-6",
    sonnet: "anthropic/claude-sonnet-4-5",
    haiku: "anthropic/claude-haiku-3-5",
    "gemini-flash": "google/gemini-2.5-flash",
    "gemini-pro": "google/gemini-2.5-pro",
    // OpenClaw format (without provider/)
    "claude-opus-4-6": "anthropic/claude-opus-4-6",
    "claude-sonnet-4-5": "anthropic/claude-sonnet-4-5",
    "claude-haiku-3-5": "anthropic/claude-haiku-3-5",
    "gemini-2.5-flash": "google/gemini-2.5-flash",
    "gemini-2.5-pro": "google/gemini-2.5-pro",
    // MiniMax
    minimax: "minimax/MiniMax-M3.1-Flash",
    "MiniMax-M3.1-Flash": "minimax/MiniMax-M3.1-Flash",
    "minimax-m3.1-flash": "minimax/MiniMax-M3.1-Flash",
    "minimax/minimax-m3.1-flash": "minimax/MiniMax-M3.1-Flash",
    "MiniMax-M4": "minimax/MiniMax-M4",
    "minimax-m4": "minimax/MiniMax-M4",
    "minimax/minimax-m4": "minimax/MiniMax-M4",
    "MiniMax-M3": "minimax/MiniMax-M3",
    "minimax-m3": "minimax/MiniMax-M3",
    "minimax/minimax-m3": "minimax/MiniMax-M3",
    // Explicit legacy IDs still describe historical sessions.
    "MiniMax-M2.5": "minimax/minimax-m2.5",
    "minimax-m2.5": "minimax/minimax-m2.5",
    "minimax/MiniMax-M2.5": "minimax/minimax-m2.5",
    "MiniMax-M2.7": "minimax/MiniMax-M2.7",
    "minimax-m2.7": "minimax/MiniMax-M2.7",
    "minimax/minimax-m2.7": "minimax/MiniMax-M2.7",
  };

  return aliasMap[modelId] || modelId;
}
