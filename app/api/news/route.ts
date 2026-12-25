import { readNews, updateNews } from '@/src/server/news';
import { prepareHebrew } from '@/src/server/newsAi';

export const dynamic = 'force-dynamic';

/** What is stored, at once. */
export async function GET() {
  return Response.json(readNews());
}

/** Fetches news when what is stored is older than 30 minutes, or always with {"force": true}. With {"translate": false} nothing is sent to the AI model. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const feed = await updateNews({ force: body?.force === true });
  if (body?.translate !== false) void prepareHebrew().catch((error) => console.warn('Headlines could not be translated ahead:', error)); // the news does not wait for it
  return Response.json(feed);
}
