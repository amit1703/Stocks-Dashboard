import { QuotaExceededError } from './index';

/** The day of the next report by ticker, as '2027-02-02'. */
export type ReportCalendar = Record<string, string>;

// The key is part of the URL, so errors name the service and never the URL.
async function defaultFetchText(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Alpha Vantage answered ${response.status}`);
  return response.text();
}

// symbol, name (in quotes when it holds a comma), reportDate
const LINE = /^([^,"]+),(?:"(?:[^"]|"")*"|[^,]*),(\d{4}-\d{2}-\d{2}),/;

/** The reports of the next three months, of all companies in one request. The answer is a CSV file. */
export async function fetchReportCalendar(
  apiKey: string, fetchText: (url: string) => Promise<string> = defaultFetchText,
): Promise<ReportCalendar> {
  const text = await fetchText(`https://www.alphavantage.co/query?function=EARNINGS_CALENDAR&horizon=3month&apikey=${apiKey}`);
  // Messages come as JSON, and can quote the key.
  if (!text.startsWith('symbol,')) throw new QuotaExceededError(text.slice(0, 300).replaceAll(apiKey, '<key>'));
  const calendar: ReportCalendar = {};
  for (const line of text.split(/\r?\n/).slice(1)) {
    const [, symbol, date] = LINE.exec(line) ?? [];
    if (!symbol) continue;
    const ticker = symbol.replaceAll('.', '-'); // BRK.B here is BRK-B at the SEC
    if (!calendar[ticker] || date < calendar[ticker]) calendar[ticker] = date;
  }
  if (Object.keys(calendar).length === 0) throw new Error('Alpha Vantage has no companies in its report calendar');
  return calendar;
}
