import { parseLang } from '@/src/i18n/lang';
import { readNewsAi, updateNewsAi } from '@/src/server/newsAi';

export const dynamic = 'force-dynamic';

const langOf = (request: Request) => parseLang(new URL(request.url).searchParams.get('lang') ?? undefined);

/** The stored summaries and translations, at once. */
export async function GET(request: Request) {
  return Response.json(readNewsAi(langOf(request)));
}

/** Writes a part of what is missing. "more" in the answer says whether to ask again. */
export async function POST(request: Request) {
  return Response.json(await updateNewsAi(langOf(request)));
}
