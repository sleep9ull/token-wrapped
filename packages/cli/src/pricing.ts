// Per-1M token USD pricing: [input, output, cacheRead, cacheWrite]
type RateTuple = readonly [number, number, number, number];

const DEFAULT_RATES: RateTuple = [2.0, 8.0, 0.2, 2.0];

function pickRates(modelName: string): RateTuple {
  const m = modelName.toLowerCase();

  // Anthropic Claude
  if (m.includes('claude') || m.includes('opus') || m.includes('sonnet') || m.includes('haiku')) {
    if (m.includes('opus')) return [15.0, 75.0, 1.5, 18.75];
    if (m.includes('haiku')) return [0.8, 4.0, 0.08, 1.0];
    return [3.0, 15.0, 0.3, 3.75];
  }

  // OpenAI GPT / Codex / o-series
  if (m.includes('gpt-6') || m.includes('gpt-5') || m.includes('codex')) {
    if (m.includes('mini') || m.includes('nano')) return [0.4, 1.6, 0.1, 0.4];
    return [2.5, 10.0, 0.25, 2.5];
  }
  if (/\bo4-mini\b/.test(m)) return [1.1, 4.4, 0.275, 1.1];
  if (/\b(o3|o1)\b/.test(m)) {
    return m.includes('mini') ? [1.1, 4.4, 0.275, 1.1] : [10.0, 40.0, 2.5, 10.0];
  }
  if (m.includes('gpt-4.1')) {
    if (m.includes('nano')) return [0.1, 0.4, 0.025, 0.1];
    if (m.includes('mini')) return [0.4, 1.6, 0.1, 0.4];
    return [2.0, 8.0, 0.5, 2.0];
  }
  if (m.includes('gpt-4o')) {
    return m.includes('mini') ? [0.15, 0.6, 0.075, 0.15] : [2.5, 10.0, 1.25, 2.5];
  }

  // Google Gemini
  if (m.includes('gemini')) {
    if (m.includes('flash') || m.includes('lite')) return [0.15, 0.6, 0.0375, 0.15];
    return [1.25, 10.0, 0.31, 1.25];
  }

  // DeepSeek
  if (m.includes('deepseek')) {
    return [0.27, 1.1, 0.07, 0.27];
  }

  // Qwen / Kimi / GLM / MiniMax
  if (m.includes('qwen') || m.includes('kimi') || m.includes('glm') || m.includes('minimax')) {
    return [0.5, 2.0, 0.1, 0.5];
  }

  return DEFAULT_RATES;
}

export function estimateModelCost(
  model: string,
  input: number,
  output: number,
  cacheRead: number,
  cacheWrite: number
): number {
  const [inRate, outRate, crRate, cwRate] = pickRates(model);
  return (
    (Math.max(0, input) * inRate +
      Math.max(0, output) * outRate +
      Math.max(0, cacheRead) * crRate +
      Math.max(0, cacheWrite) * cwRate) /
    1_000_000
  );
}
