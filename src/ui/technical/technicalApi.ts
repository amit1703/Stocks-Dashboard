import type { Mark, MarkKind, TechnicalPageData, TechSettings, Timeframe } from '@/src/technical/types';

/** The ticker has no price history anywhere. */
export class UnknownTickerError extends Error {}

const urlOf = (ticker: string) => `/api/technical/${encodeURIComponent(ticker)}`;

async function send(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init);
  if (response.status === 404) throw new UnknownTickerError();
  if (!response.ok) throw new Error(`Technical request failed with status ${response.status}`);
  return response;
}

export async function fetchTechnicalPage(ticker: string, timeframe: Timeframe, settings: TechSettings): Promise<TechnicalPageData> {
  return (await send(`${urlOf(ticker)}?tf=${timeframe}&strength=${settings.pivotStrength}&channel=${settings.channelBars}`)).json();
}

export async function fetchMarks(ticker: string): Promise<Mark[]> {
  return (await send(`${urlOf(ticker)}/marks`)).json();
}

export async function addMark(ticker: string, kind: MarkKind, value: number): Promise<Mark> {
  return (await send(`${urlOf(ticker)}/marks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, value }),
  })).json();
}

export async function removeMark(ticker: string, id: number): Promise<void> {
  await send(`${urlOf(ticker)}/marks?id=${id}`, { method: 'DELETE' });
}
