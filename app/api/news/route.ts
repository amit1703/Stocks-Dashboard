import { readNews, updateNews } from '@/src/server/news';

export const dynamic = 'force-dynamic';

/** What is stored, at once. */
export async function GET() {
  return Response.json(readNews());
}

/** Fetches news when what is stored is older than 30 minutes, or always with {"force": true}. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  return Response.json(await updateNews({ force: body?.force === true }));
}
