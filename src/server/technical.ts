import { SAMPLE_TICKERS } from '@/fixtures';
import { sampleOpinion, samplePage, sampleRows } from '@/fixtures/technical/samplePage';
import type { Lang } from '@/src/i18n/lang';
import type { Mark, MarkKind, Opinion, TechnicalPageData, TechnicalRow, TechSettings, Timeframe } from '@/src/technical/types';

// STUBS. Everything here answers sample data, in every DATA_MODE, until Task 15 of
// docs/superpowers/plans/2026-12-24-technical-screen.md puts live candles behind the same functions.

export class TechnicalNotFoundError extends Error {
  constructor(ticker: string) {
    super(`No price history for ticker ${ticker}`);
    this.name = 'TechnicalNotFoundError';
  }
}

// In memory: changes are lost on restart.
let marks: Mark[] = [];
let lastMarkId = 0;

function checkTicker(ticker: string): void {
  if (!SAMPLE_TICKERS.some((t) => t === ticker.toUpperCase())) throw new TechnicalNotFoundError(ticker);
}

export async function getTechnicalPage(ticker: string, timeframe: Timeframe, settings: TechSettings): Promise<TechnicalPageData> {
  checkTicker(ticker);
  return { ...samplePage(ticker, timeframe), settings };
}

export async function listTechnicalRows(): Promise<TechnicalRow[]> {
  return sampleRows;
}

export async function listMarks(ticker: string): Promise<Mark[]> {
  return marks.filter((m) => m.ticker === ticker.toUpperCase());
}

/** The same mark twice is one mark. */
export async function addMark(ticker: string, kind: MarkKind, value: number): Promise<Mark> {
  const existing = (await listMarks(ticker)).find((m) => m.kind === kind && m.value === value);
  if (existing) return existing;
  const mark: Mark = { id: ++lastMarkId, ticker: ticker.toUpperCase(), kind, value };
  marks.push(mark);
  return mark;
}

export async function removeMark(ticker: string, id: number): Promise<void> {
  marks = marks.filter((m) => m.id !== id || m.ticker !== ticker.toUpperCase());
}

export async function getOpinion(ticker: string, lang: Lang): Promise<Opinion> {
  checkTicker(ticker);
  return { ...sampleOpinion, lang };
}
