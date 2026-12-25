import { z } from 'zod';
import type { Tokens } from '@/src/ai/prices';
import { LIMIT_REACHED, type AiPart } from '@/src/ai/spending';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite'; // the cheapest one that Google does not call previous generation
const TIMEOUT = 90 * 1000;
const VIDEO_TIMEOUT = 5 * 60 * 1000; // Node gives up on a silent answer after this time anyway
const VIDEO_FPS = 0.2; // a picture every 5 seconds is enough for people who talk, and costs about half of the default
const MAX_OUTPUT = 16_384; // stops a model that repeats itself

export interface Prompt { part: AiPart; system: string; input: unknown; schema: object; video?: string; } // video: the address of a public YouTube video
/** Sends one prompt and returns the JSON answer. The caller checks its shape. */
export type Generate = (prompt: Prompt) => Promise<unknown>;

/** Its message is shown to the reader, so each one has a translation in src/i18n/notes.ts. */
export class GeminiError extends Error {}
/** Nothing was sent, because it could pass the monthly limit that the reader set. */
export class SpendingLimitError extends GeminiError { constructor() { super(LIMIT_REACHED); } }
export const NOT_HEBREW = 'Gemini answered in English instead of Hebrew.';

const responseSchema = z.object({
  candidates: z.array(z.object({
    finishReason: z.string().optional(),
    content: z.object({ parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })).optional() }).optional(),
  })).optional(),
});

const count = z.number().catch(0);
const usageSchema = z.object({
  usageMetadata: z.object({
    promptTokenCount: z.number(), candidatesTokenCount: count, thoughtsTokenCount: count,
    promptTokensDetails: z.array(z.object({ modality: z.string(), tokenCount: count })).catch([]),
  }),
});

/** What an answer used, as Google counted it. */
function usedBy(body: string): Tokens | 'unknown' {
  try {
    const { usageMetadata: usage } = usageSchema.parse(JSON.parse(body));
    return {
      input: usage.promptTokenCount, output: usage.candidatesTokenCount + usage.thoughtsTokenCount,
      audio: usage.promptTokensDetails.filter(({ modality }) => modality === 'AUDIO').reduce((sum, { tokenCount }) => sum + tokenCount, 0),
    };
  } catch {
    return 'unknown';
  }
}

/**
 * Asked before each request. Throws SpendingLimitError when it may not be sent. What it returns is told what the
 * request used: 'unknown' when it was probably paid for but no numbers came, and null when it cost nothing.
 */
export type Meter = (prompt: Prompt) => (used: Tokens | 'unknown' | null) => void;

function messageFor(status: number, body: string): string {
  // Prepaid credit that ran out does not turn into the free tier: every request fails until something is changed.
  if (status === 402 || (status === 429 && /credits? .*depleted/i.test(body))) return 'The credit of the Gemini key is used up. Add credit, or put a free key in GEMINI_API_KEY in .env.local.';
  if (status === 401 || status === 403 || body.includes('API_KEY_INVALID')) return 'Gemini did not accept the key. Check GEMINI_API_KEY in .env.local.';
  if (status === 404) return 'Gemini does not offer this model. Check GEMINI_MODEL in .env.local.';
  if (status === 429) return 'The Gemini limit is used up for now. Try again later.';
  return status >= 500 ? 'Gemini could not be reached.' : 'Gemini gave no usable answer.';
}

export function geminiClient(key: string, model = DEFAULT_MODEL, send: typeof fetch = fetch, meter?: Meter): Generate {
  return async (prompt) => {
    const { system, input, schema, video } = prompt;
    const done = meter?.(prompt);
    let response: Response;
    let body: string;
    try {
      response = await send(`${API}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [
            ...(video ? [{ fileData: { fileUri: video }, videoMetadata: { fps: VIDEO_FPS } }] : []),
            { text: JSON.stringify(input) },
          ] }],
          generationConfig: {
            responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: MAX_OUTPUT,
            ...(video && { mediaResolution: 'MEDIA_RESOLUTION_LOW' }),
          },
        }),
        signal: AbortSignal.timeout(video ? VIDEO_TIMEOUT : TIMEOUT),
        cache: 'no-store',
      });
      body = await response.text();
    } catch (cause) {
      // An answer that took too long was still being written, and is probably paid for.
      done?.(cause instanceof Error && cause.name === 'TimeoutError' ? 'unknown' : null);
      throw new GeminiError('Gemini could not be reached.', { cause });
    }
    done?.(response.ok ? usedBy(body) : null);
    if (!response.ok) throw new GeminiError(messageFor(response.status, body), { cause: `${response.status}: ${body.slice(0, 500)}` });
    try {
      const candidate = responseSchema.parse(JSON.parse(body)).candidates?.[0];
      if (candidate?.finishReason !== 'STOP') throw new Error(`Stopped with ${candidate?.finishReason ?? 'no answer'}`);
      return JSON.parse((candidate.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? '').join(''));
    } catch (cause) {
      throw new GeminiError('Gemini gave no usable answer.', { cause });
    }
  };
}
