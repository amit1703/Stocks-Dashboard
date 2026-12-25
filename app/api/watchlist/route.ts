import { addToWatchlist, listWatchlist, orderWatchlist, refreshWatchlist, removeFromWatchlist } from '@/src/server/watchlist';

export const dynamic = 'force-dynamic';

const missingTicker = () => Response.json({ error: 'missing_ticker' }, { status: 400 });

/** What is stored, at once. With ?refresh=1, after loading the prices and report dates that are too old. */
export async function GET(request?: Request) {
  const refresh = request && new URL(request.url).searchParams.get('refresh') === '1';
  return Response.json(await (refresh ? refreshWatchlist() : listWatchlist()));
}

/** The order of the list: { "tickers": ["NVDA", "AMD"] } */
export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  if (!Array.isArray(body?.tickers) || !body.tickers.every((ticker: unknown) => typeof ticker === 'string')) {
    return Response.json({ error: 'missing_tickers' }, { status: 400 });
  }
  await orderWatchlist(body.tickers);
  return new Response(null, { status: 204 });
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
