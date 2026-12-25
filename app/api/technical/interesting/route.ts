import { listInterestingCharts } from '@/src/server/interesting';
import { settingsFromQuery } from '@/src/server/techSettings';

export const dynamic = 'force-dynamic';

/** With ?stored=1 it answers at once from the prices there are, and fetches none. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  return Response.json(await listInterestingCharts(settingsFromQuery(searchParams), undefined, { storedOnly: searchParams.get('stored') === '1' }));
}
