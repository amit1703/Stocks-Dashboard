import { listWatchlistTickers } from '@/src/server/watchlist';

export const dynamic = 'force-dynamic';

/** Only the tickers, for lists that mark the stocks in the watchlist. */
export async function GET() {
  return Response.json(listWatchlistTickers());
}
