import { z } from 'zod';
import { parseLang } from '@/src/i18n/lang';
import { readNewsAi, updateNewsAi } from '@/src/server/newsAi';

export const dynamic = 'force-dynamic';

const langOf = (request: Request) => parseLang(new URL(request.url).searchParams.get('lang') ?? undefined);

/** The stored summaries and translations, at once. */
export async function GET(request: Request) {
  return Response.json(readNewsAi(langOf(request)));
}

const MAX_IDS = 50;
const idsSchema = z.object({ ids: z.array(z.string()).min(1).max(MAX_IDS) });

/**
 * Writes the summary, or with part=headlines translates some: those of {"ids": [...]}, or else the next ones. "more"
 * says whether headlines are left. retry=1: also soon after a failure.
 */
export async function POST(request: Request) {
  const query = new URL(request.url).searchParams;
  const body = idsSchema.safeParse(await request.json().catch(() => null));
  return Response.json(await updateNewsAi(langOf(request), query.get('part') === 'headlines' ? 'headlines' : 'summary', undefined, {
    retry: query.get('retry') === '1', ...(body.success && { ids: body.data.ids }),
  }));
}
