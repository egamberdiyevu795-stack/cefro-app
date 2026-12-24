import "server-only";

/**
 * Price estimates for AI calls: the live evaluation report, and the cost of every AI call stored in ai_calls (the daily
 * budget and the admin panel's spend, server/cost/ai-cost.ts). Not used for billing students.
 *
 * Prices are USD per 1M tokens. Gemini bills thinking tokens as output; GeminiEvaluationModel already adds thinking
 * tokens to `outputTokens`, so output is priced once at the output rate.
 *
 * The defaults could not be checked against Google's own pricing page from the development sandbox (the host is not
 * reachable there). They are the figures third-party trackers list for gemini-3.8-flash in November 2026: $0.75
 * input / $3.75 output, said to be an introductory rate until 31 Dec 2026 ($1.50 / $7.50 after that). Set
 * EVAL_PRICE_INPUT_PER_M and EVAL_PRICE_OUTPUT_PER_M to override them.
 */
export interface TokenPrice {
  inputPerMillion: number;
  outputPerMillion: number;
  /** Where the numbers come from, printed in the report. */
  source: string;
}

const UNVERIFIED = "unverified: third-party trackers, Nov 2026; check ai.google.dev/gemini-api/docs/pricing";

export const DEFAULT_PRICES: Record<string, TokenPrice> = {
  // Longer names first: "gemini-3.8-flash" would match them too. The rate doubles on 1 Jan 2027, so that one is used already.
  "gemini-3.8-flash-tts": { inputPerMillion: 1, outputPerMillion: 18, source: "Google Cloud text-to-speech pricing, from 1 Jan 2027" },
  "gemini-3.8-flash-lite-tts": { inputPerMillion: 1, outputPerMillion: 12, source: "Google Cloud text-to-speech pricing, from 1 Jan 2027" },
  "gemini-3.8-flash": { inputPerMillion: 0.75, outputPerMillion: 3.75, source: `introductory rate until 31 Dec 2026, ${UNVERIFIED}` },
  "claude-opus-5-5": { inputPerMillion: 4, outputPerMillion: 20, source: "Anthropic API list price, Nov 2026" },
  "gpt-4o-transcribe": { inputPerMillion: 6, outputPerMillion: 10, source: "OpenAI audio-input and text-output token rates; unverified from the sandbox" },
};

/**
 * The price used when a model is not in the table: the dearest one listed, so the daily budget (server/cost/ai-cost.ts)
 * stops early rather than late. Only for budget accounting; the live report still prints "n/a".
 */
export const FALLBACK_BUDGET_PRICE: TokenPrice = { inputPerMillion: 6, outputPerMillion: 20, source: "unknown model: the dearest listed price" };

/** Price for `model`: environment override first, then the table (exact id or a "-suffixed" version of it), else null. */
export function priceFor(model: string, env: Record<string, string | undefined> = process.env): TokenPrice | null {
  const input = Number(env.EVAL_PRICE_INPUT_PER_M);
  const output = Number(env.EVAL_PRICE_OUTPUT_PER_M);
  if (env.EVAL_PRICE_INPUT_PER_M && env.EVAL_PRICE_OUTPUT_PER_M && Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0) {
    return { inputPerMillion: input, outputPerMillion: output, source: "EVAL_PRICE_INPUT_PER_M / EVAL_PRICE_OUTPUT_PER_M" };
  }
  const key = Object.keys(DEFAULT_PRICES).find((id) => model === id || model.startsWith(`${id}-`));
  return key ? DEFAULT_PRICES[key] : null;
}

/** Cost in USD of one evaluation, or null when the price or a token count is unknown (never guessed). */
export function costUsd(tokens: { inputTokens: number | null; outputTokens: number | null }, price: TokenPrice | null): number | null {
  if (!price || tokens.inputTokens === null || tokens.outputTokens === null) return null;
  return (tokens.inputTokens * price.inputPerMillion + tokens.outputTokens * price.outputPerMillion) / 1_000_000;
}

/** "$0.0123"; "n/a" for an unknown cost. */
export function formatUsd(cost: number | null): string {
  return cost === null ? "n/a" : `$${cost.toFixed(4)}`;
}
