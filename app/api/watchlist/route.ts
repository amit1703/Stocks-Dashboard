import { addToWatchlist, listWatchlist, removeFromWatchlist } from '@/src/server/watchlist';

export const dynamic = 'force-dynamic';

const missingTicker = () => Response.json({ error: 'missing_ticker' }, { status: 400 });

export async function GET() {
  return Response.json(await listWatchlist());
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.ticker !== 'string' || !body.ticker.trim()) return missingTicker();
  await addToWatchlist(body.ticker.trim());
  return new Response(null, { status: 204 });
}

export async function DELETE(request: Request) {
  const ticker = new URL(request.url).searchParams.get('ticker')?.trim();
  if (!ticker) return missingTicker();
  await removeFromWatchlist(ticker);
  return new Response(null, { status: 204 });
}
