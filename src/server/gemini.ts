import { geminiClient, GeminiError, type Generate } from '@/src/news/gemini';
import { liveDeps, type LiveDeps } from './live';
import { currentModel, meterOf } from './spending';

export class NoGeminiKeyError extends Error {
  constructor() {
    super('GEMINI_API_KEY is not set');
    this.name = 'NoGeminiKeyError';
  }
}

/** What a text that is written on request needs. generate is null without a key. */
export interface ReadingDeps { live: LiveDeps; generate: Generate | null; model: string; }

/** The one way to Gemini for the whole dashboard, so that everything is counted and has one limit. Null without a key. */
export function liveGenerate(): Generate | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? geminiClient(key, currentModel(), fetch, meterOf(liveDeps(), currentModel())) : null;
}

export const readingDeps = (): ReadingDeps => ({ live: liveDeps(), generate: liveGenerate(), model: currentModel() });

/** The answer of an API route when the model wrote nothing, or null for any other error. */
export function geminiErrorResponse(error: unknown): Response | null {
  if (error instanceof NoGeminiKeyError) return Response.json({ error: 'no_gemini_key' }, { status: 503 });
  if (!(error instanceof GeminiError)) return null;
  console.warn('No answer from the AI:', error);
  return Response.json({ error: 'gemini_failed', message: error.message }, { status: 502 });
}
