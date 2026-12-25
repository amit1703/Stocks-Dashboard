import { parseLang } from '@/src/i18n/lang';
import { CompanyNotFoundError } from '@/src/server/company';
import { geminiErrorResponse } from '@/src/server/gemini';
import { unavailableResponse } from '@/src/server/respond';
import { getReview, readReview } from '@/src/server/review';

type Context = { params: Promise<{ ticker: string }> };

async function answer(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await work());
  } catch (error) {
    if (error instanceof CompanyNotFoundError) return Response.json({ error: 'not_found' }, { status: 404 });
    return geminiErrorResponse(error) ?? unavailableResponse(error);
  }
}

/** The review that is already written, or null. Costs nothing. */
export async function GET(request: Request, { params }: Context) {
  const { ticker } = await params;
  return answer(() => readReview(ticker, parseLang(new URL(request.url).searchParams.get('lang') ?? undefined)));
}

/** Asks for a review of the latest results, in the language of the body. */
export async function POST(request: Request, { params }: Context) {
  const { ticker } = await params;
  const body = await request.json().catch(() => null);
  return answer(() => getReview(ticker, parseLang(body?.lang)));
}
