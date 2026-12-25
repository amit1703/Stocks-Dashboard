import { cookies } from 'next/headers';
import { LAST_STOCK_COOKIE } from '@/src/ui/shell/lastStock';
import { listWatchlist } from './watchlist';

/** The stock to open when none was named: the last one looked at, or else the first in the watchlist. */
export async function currentStock(): Promise<string | null> {
  const last = (await cookies()).get(LAST_STOCK_COOKIE)?.value.trim();
  return last || ((await listWatchlist())[0]?.ticker ?? null);
}
