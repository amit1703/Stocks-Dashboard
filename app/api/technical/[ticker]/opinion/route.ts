import { parseLang } from '@/src/i18n/lang';
import { GeminiError } from '@/src/news/gemini';
import { unavailableResponse } from '@/src/server/respond';
import { getOpinion, NoGeminiKeyError, TechnicalNotFoundError } from '@/src/server/technical';

/** Asks for a reading of the chart, in the language of the body. */
export async function POST(request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const body = await request.json().catch(() => null);
  try {
    return Response.json(await getOpinion((await params).ticker, parseLang(body?.lang)));
  } catch (error) {
    if (error instanceof TechnicalNotFoundError) return Response.json({ error: 'not_found' }, { status: 404 });
    if (error instanceof NoGeminiKeyError) return Response.json({ error: 'no_gemini_key' }, { status: 503 });
    if (error instanceof GeminiError) {
      console.warn('No AI opinion:', error);
      return Response.json({ error: 'gemini_failed', message: error.message }, { status: 502 });
    }
    return unavailableResponse(error);
  }
}
