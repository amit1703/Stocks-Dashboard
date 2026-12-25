export interface Tokens { input: number; audio: number; output: number; } // audio: the part of the input that is sound

interface Price { input: number; output: number; audio?: number; } // audio: where sound costs something else

/**
 * Dollars for a million tokens on the paid tier, from https://ai.google.dev/gemini-api/docs/pricing on December 25, 2026.
 * The name of a model also stands for its versions, such as -preview and -001.
 */
const PRICES: Record<string, Price> = {
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5 },
  'gemini-3.8-flash': { input: 1.5, output: 7.5 }, // the prices from January 1, 2027; until then it is half of that
  'gemini-3.6-flash': { input: 1.5, output: 7.5 }, // the same
  'gemini-3.1-flash-lite': { input: 0.25, output: 1.5, audio: 0.5 },
  'gemini-3.1-pro': { input: 4, output: 18 },      // the price of long requests; short ones cost less
  'gemini-3-flash': { input: 0.5, output: 3, audio: 1 },
  'gemini-2.5-flash-lite': { input: 0.1, output: 0.4, audio: 0.3 },
  'gemini-4-hydrogen': { input: 1.5, output: 7.5 },
  'gemini-4-neon': { input: 3, output: 15 },
  'gemini-4-carbon': { input: 4, output: 20 },
};
const DEAREST = PRICES['gemini-4-carbon'];

const priceOf = (model: string): Price | undefined =>
  PRICES[Object.keys(PRICES).find((name) => model === name || model.startsWith(`${name}-`)) ?? ''];

export const isPriced = (model: string): boolean => priceOf(model) !== undefined;

/** In dollars. A model that is not in the list counts as the dearest one, so that the limit stops too early and not too late. */
export function costOf(model: string, { input, audio, output }: Tokens): number {
  const price = priceOf(model) ?? DEAREST;
  return ((input - audio) * price.input + audio * (price.audio ?? price.input) + output * price.output) / 1_000_000;
}
