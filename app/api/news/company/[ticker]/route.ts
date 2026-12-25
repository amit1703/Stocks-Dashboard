import { tickerFromParam } from '@/app/stock/[ticker]/tickerFromParam';
import { parseLang } from '@/src/i18n/lang';
import { getCompanyNews } from '@/src/server/companyNews';

export const dynamic = 'force-dynamic';

interface Context { params: Promise<{ ticker: string }>; }

async function respond(request: Request, { params }: Context, translate: boolean) {
  try {
    const lang = parseLang(new URL(request.url).searchParams.get('lang') ?? undefined);
    return Response.json(await getCompanyNews(tickerFromParam((await params).ticker), lang, { translate }));
  } catch (error) {
    console.warn('The news of a company could not be loaded:', error);
    return Response.json({ error: 'upstream_unavailable' }, { status: 503 });
  }
}

/** The latest headlines about a company. */
export const GET = (request: Request, context: Context) => respond(request, context, false);

/** The same, after translating the headlines that are not in Hebrew yet. */
export const POST = (request: Request, context: Context) => respond(request, context, true);
