import { z } from 'zod';
import { companyName } from '@/src/companies/names';
import type { NewsItem } from './types';

const recentSchema = z.object({ filings: z.object({ recent: z.object({
  accessionNumber: z.array(z.string()), acceptanceDateTime: z.array(z.string()),
  form: z.array(z.string()), items: z.array(z.string()), primaryDocument: z.array(z.string()),
}) }) });

// Insider trades (forms 4 and 144) are left out: a large company files several a week.
const FORMS: Record<string, string> = {
  '10-Q': 'Quarterly report', '10-K': 'Annual report', '20-F': 'Annual report', '40-F': 'Annual report',
  '6-K': 'Company report', 'SCHEDULE 13D': 'An investor reported a large stake',
};
// The item numbers of Form 8-K, in the order in which they make the better headline.
const EVENTS: [string, string][] = [
  ['1.03', 'Bankruptcy'], ['4.02', 'Earlier financial statements can no longer be relied on'],
  ['2.02', 'Quarterly results'], ['2.01', 'Completed an acquisition or sale'],
  ['5.02', 'Executive or board change'], ['1.01', 'Signed a major agreement'], ['1.02', 'Ended a major agreement'],
  ['1.05', 'Cybersecurity incident'], ['2.03', 'Took on major debt'], ['2.05', 'Restructuring or layoffs'],
  ['2.06', 'Major write-down'], ['3.01', 'Listing notice from the exchange'], ['3.02', 'Sold unregistered shares'],
  ['4.01', 'Changed its auditor'], ['5.07', 'Shareholder vote results'], ['7.01', 'Published information for investors'],
  ['8.01', 'Other event'],
];

function titleOf(form: string, items: string): string | null {
  const base = form.replace(/\/A$/, '');
  const amended = form === base ? '' : ', amended';
  if (base !== '8-K') return FORMS[base] ? `${FORMS[base]} (${base}${amended})` : null;
  const codes = items.split(',');
  const events = EVENTS.filter(([code]) => codes.includes(code)).map(([, label]) => label).slice(0, 2);
  return `${events.join('; ') || 'Company event'} (8-K${amended})`;
}

/** When each set of quarterly results was filed, newest first as the SEC lists them. Foreign companies do not file these. */
export function parseResultsTimes(json: unknown): string[] {
  const { recent } = recentSchema.parse(json).filings;
  return recent.acceptanceDateTime.filter((at, i) =>
    recent.form[i] === '8-K' && (recent.items[i] ?? '').split(',').includes('2.02') && !Number.isNaN(Date.parse(at)));
}

/** The filings since a date worth reading, from https://data.sec.gov/submissions/CIK##########.json */
export function parseFilings(json: unknown, company: { ticker: string; cik: string; name: string }, since: Date): NewsItem[] {
  const { recent } = recentSchema.parse(json).filings;
  return recent.form.flatMap((form, i) => {
    const time = Date.parse(recent.acceptanceDateTime[i]);
    const title = titleOf(form, recent.items[i] ?? '');
    if (!title || Number.isNaN(time) || time < since.getTime()) return [];
    const url = `https://www.sec.gov/Archives/edgar/data/${Number(company.cik)}/${recent.accessionNumber[i].replaceAll('-', '')}/${recent.primaryDocument[i]}`;
    return [{
      id: url, source: 'sec' as const, kind: 'filing' as const, publisher: 'SEC',
      title: `${companyName(company.ticker, company.name)}: ${title}`, summary: '', url, publishedAt: new Date(time).toISOString(),
      topics: [], form, general: false, tickers: [{ ticker: company.ticker, named: true }],
    }];
  });
}
