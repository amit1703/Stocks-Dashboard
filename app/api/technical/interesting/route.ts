import { listInterestingCharts } from '@/src/server/technical';
import { settingsFromQuery } from '@/src/server/techSettings';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return Response.json(await listInterestingCharts(settingsFromQuery(new URL(request.url).searchParams)));
}
