import { unavailableResponse } from '@/src/server/respond';
import { getTechnicalPage, TechnicalNotFoundError } from '@/src/server/technical';
import { CHANNEL_BARS, DEFAULT_SETTINGS, PIVOT_STRENGTHS, type TechSettings } from '@/src/technical/types';
import { timeframeFromQuery } from '@/src/ui/shell/paths';

/** A value that is not offered falls back to the default. */
const settingsFrom = (query: URLSearchParams): TechSettings => ({
  pivotStrength: PIVOT_STRENGTHS.find((n) => String(n) === query.get('strength')) ?? DEFAULT_SETTINGS.pivotStrength,
  channelBars: CHANNEL_BARS.find((n) => String(n) === query.get('channel')) ?? DEFAULT_SETTINGS.channelBars,
});

export async function GET(request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const query = new URL(request.url).searchParams;
  try {
    const timeframe = timeframeFromQuery({ tf: query.get('tf') ?? undefined });
    return Response.json(await getTechnicalPage((await params).ticker, timeframe, settingsFrom(query)));
  } catch (error) {
    if (error instanceof TechnicalNotFoundError) return Response.json({ error: 'not_found' }, { status: 404 });
    return unavailableResponse(error);
  }
}
