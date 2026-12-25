import { parseLang } from '@/src/i18n/lang';
import { geminiErrorResponse } from '@/src/server/gemini';
import { unavailableResponse } from '@/src/server/respond';
import { getOpinion, TechnicalNotFoundError } from '@/src/server/technical';

/** Asks for a reading of the chart, in the language of the body. */
export async function POST(request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const body = await request.json().catch(() => null);
  try {
    return Response.json(await getOpinion((await params).ticker, parseLang(body?.lang)));
  } catch (error) {
    if (error instanceof TechnicalNotFoundError) return Response.json({ error: 'not_found' }, { status: 404 });
    return geminiErrorResponse(error) ?? unavailableResponse(error);
  }
}
