import { unavailableResponse } from '@/src/server/respond';
import { settingsFromQuery } from '@/src/server/techSettings';
import { getTechnicalPage, TechnicalNotFoundError } from '@/src/server/technical';
import { timeframeFromQuery } from '@/src/ui/shell/paths';

export async function GET(request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const query = new URL(request.url).searchParams;
  try {
    const timeframe = timeframeFromQuery({ tf: query.get('tf') ?? undefined });
    return Response.json(await getTechnicalPage((await params).ticker, timeframe, settingsFromQuery(query)));
  } catch (error) {
    if (error instanceof TechnicalNotFoundError) return Response.json({ error: 'not_found' }, { status: 404 });
    return unavailableResponse(error);
  }
}
