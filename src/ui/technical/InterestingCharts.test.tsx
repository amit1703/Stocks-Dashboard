import { render, screen, within } from '@testing-library/react';
import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import { stripIsolates } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { InterestingCharts as Found, InterestingStock } from '@/src/technical/interesting';
import type { SetupEvent } from '@/src/technical/setups';
import { InterestingCharts } from './InterestingCharts';

const T = Date.UTC(2026, 11, 24) / 1000;
const NVDA: InterestingStock = {
  ticker: 'NVDA', name: 'NVIDIA', group: 'breakout', close: 212.4, changePct: 3.14, closes: [200, 205, 212.4], guide: [210, 210, 210], oldPricesT: null,
  events: [{ kind: 'break', of: 'level', direction: 'up', price: 210, daysAgo: 0 }],
};
const found = (stocks: InterestingStock[], rest: Partial<Found> = {}): Found =>
  ({ stocks, scanned: 30, failed: [], sources: ['yahoo'], asOf: { t: T, complete: true }, ...rest });
const serve = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async (url: string) =>
  (url === '/api/watchlist/tickers' ? Response.json(['NVDA']) : Response.json(body, { status }))));
const show = (lang: Lang = 'en') => render(<LanguageProvider lang={lang}><InterestingCharts /></LanguageProvider>);
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

test('a stock stands in its group with its price, a small chart and what happened, and opens its chart', async () => {
  serve(found([NVDA]));
  show();
  const group = await screen.findByRole('region', { name: 'Just broke out' });
  const link = within(group).getByRole('link');
  expect(link).toHaveAttribute('href', '/technical/NVDA');
  expect(link).toHaveTextContent('NVIDIA');
  expect(within(group).getByRole('button', { name: 'Remove NVDA from watchlist' })).toBeInTheDocument();
  expect(within(link).getByText('$212.40')).toBeInTheDocument();
  expect(within(link).getByText('+3.1%')).toHaveClass('text-pos');
  expect(within(link).getByRole('img', { name: 'Closing prices of the last three months' })).toBeInTheDocument();
  expect(within(link).getByText('Broke above resistance at $210.00 on the last trading day.')).toBeInTheDocument();
  expect(screen.getAllByRole('region')).toHaveLength(1);
  expect(screen.getByText(/30 stocks were checked/)).toBeInTheDocument();
});

test('it asks with the sensitivity that was chosen on the chart page', async () => {
  localStorage.setItem('tech.settings', '{"pivotStrength":8,"channelBars":60}');
  serve(found([]));
  show();
  await screen.findByText(/No chart stands out/);
  expect(fetch).toHaveBeenCalledWith('/api/technical/interesting?strength=8', undefined);
  expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes('interesting'))).toHaveLength(1);
});

const SENTENCES: [SetupEvent, complete: boolean, en: string, he: string][] = [
  [{ kind: 'break', of: 'level', direction: 'up', price: 210, daysAgo: 0 }, false,
    'Broke above resistance at $210.00 today, with the session still open.', 'פרצה את ההתנגדות ב-$210.00 היום, והמסחר עוד פתוח.'],
  [{ kind: 'break', of: 'level', direction: 'down', price: 190, daysAgo: 1 }, true,
    'Broke below support at $190.00, 1 trading day ago.', 'שברה את התמיכה ב-$190.00 לפני יום מסחר אחד.'],
  [{ kind: 'break', of: 'sma200d', direction: 'up', price: 180, daysAgo: 2 }, true,
    'Rose above its 200-day average, now at $180.00, 2 trading days ago.', 'עלתה מעל ממוצע 200 יום, שנמצא ב-$180.00, לפני 2 ימי מסחר.'],
  [{ kind: 'break', of: 'sma200w', direction: 'down', price: 180, daysAgo: 0 }, true,
    'Fell below its 200-week average, now at $180.00, on the last trading day.', 'ירדה מתחת לממוצע 200 שבועות, שנמצא ב-$180.00, ביום המסחר האחרון.'],
  [{ kind: 'near', of: 'level', side: 'below', price: 215, pctAway: 1.24, inside: false }, true,
    'Close to resistance at $215.00, 1.2% away.', 'קרובה להתנגדות ב-$215.00, במרחק של 1.2%.'],
  [{ kind: 'near', of: 'level', side: 'above', price: 205, pctAway: -3.5, inside: false }, true,
    'Close to support at $205.00, 3.5% away.', 'קרובה לתמיכה ב-$205.00, במרחק של 3.5%.'],
  [{ kind: 'near', of: 'level', side: 'below', price: 212, pctAway: -0.2, inside: true }, true,
    'Reached the resistance zone around $212.00.', 'הגיעה לאזור ההתנגדות סביב $212.00.'],
  [{ kind: 'near', of: 'sma200d', side: 'above', price: 210, pctAway: -1.1, inside: false }, true,
    'Close to its 200-day average at $210.00, 1.1% away.', 'קרובה לממוצע 200 יום ב-$210.00, במרחק של 1.1%.'],
  [{ kind: 'volume', ratio: 3.08 }, true, 'Volume was 3.1 times its average.', 'נפח המסחר היה פי 3.1 מהממוצע.'],
  [{ kind: 'volume', ratio: 3.08 }, false, 'Volume was 3.1 times its average on the last finished day.', 'נפח המסחר היה פי 3.1 מהממוצע ביום המסחר האחרון שהסתיים.'],
  [{ kind: 'momentum', cci: 238.4 }, true, 'Unusually strong momentum: CCI at 238.', 'מומנטום חזק במיוחד: מדד CCI ב-238.'],
  [{ kind: 'momentum', cci: -238.4 }, true, 'Unusually weak momentum: CCI at -238.', 'מומנטום חלש במיוחד: מדד CCI ב--238.'],
];
test.each(SENTENCES)('%j, finished day %s', async (event, complete, en, he) => {
  serve(found([{ ...NVDA, events: [event] }], { asOf: { t: T, complete } }));
  for (const [lang, sentence] of [['en', en], ['he', he]] as const) {
    const { unmount } = show(lang);
    const items = await screen.findAllByRole('listitem');
    expect(items.map((item) => stripIsolates(item.textContent!)).some((text) => text.includes(sentence))).toBe(true);
    unmount();
  }
});

test('old prices carry their date, and stocks without prices are named', async () => {
  serve(found([{ ...NVDA, oldPricesT: Date.UTC(2026, 11, 22) / 1000 }], { scanned: 28, failed: ['AMD', 'TSM'] }));
  show();
  expect(await screen.findByText('Prices from Dec 22, 2026')).toBeInTheDocument();
  expect(screen.getByText(/No prices for: AMD, TSM/)).toBeInTheDocument();
});

test('a scan without any prices, and a failed request, do not look like a quiet day', async () => {
  for (const [body, status] of [[found([], { scanned: 0, failed: ['AMD'], asOf: null, sources: [] }), 200], [{}, 500]] as const) {
    serve(body, status);
    const { unmount } = show();
    expect(await screen.findByRole('alert')).toHaveTextContent('The prices could not be loaded right now.');
    expect(screen.queryByText(/No chart stands out/)).not.toBeInTheDocument();
    unmount();
  }
});

test('the screen has no English left in Hebrew, other than names and CCI', async () => {
  const sample = sampleInteresting();
  serve(sample);
  const { container } = show('he');
  await screen.findAllByRole('link');
  const names = sample.stocks.flatMap((s) => [s.name, s.ticker]).sort((a, b) => b.length - a.length);
  const left = names.reduce((text, name) => text.replaceAll(name, ''), container.textContent!).replaceAll('CCI', '');
  expect(left).not.toMatch(/[A-Za-z]/);
});
