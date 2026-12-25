import { render, screen, within } from '@testing-library/react';
import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import { stripIsolates } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { MESSAGES } from '@/src/i18n/messages';
import type { InterestingCharts as Found, InterestingStock } from '@/src/technical/interesting';
import type { KeyLine, SetupEvent } from '@/src/technical/setups';
import { InterestingCharts } from './InterestingCharts';

const T = Date.UTC(2026, 11, 24) / 1000;
const DAY = 86_400;
const LINE: KeyLine = {
  price: 210, held: 105, yearExtreme: false, own: false,
  touches: [{ t: T - 120 * DAY, price: 209 }, { t: T - 80 * DAY, price: 210 }, { t: T - 30 * DAY, price: 208 }],
};
const NVDA: InterestingStock = {
  ticker: 'NVDA', name: 'NVIDIA', group: 'breakout', close: 212.4, changePct: 3.14, closes: [200, 205, 212.4], guide: [210, 210, 210], touches: [{ i: 1, price: 209 }], oldPricesT: null, own: false, strong: false,
  events: [{ kind: 'break', direction: 'up', line: LINE, daysAgo: 0, pctAway: 1.14, volume: 1.84 }],
};
const found = (stocks: InterestingStock[], rest: Partial<Found> = {}): Found =>
  ({ stocks, ownScanned: 0, scanned: 30, failed: [], waiting: 0, strongChecked: 30, strongWaiting: false, sources: ['yahoo'], asOf: { t: T, complete: true }, ...rest });
const serve = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async (url: string) =>
  (url === '/api/watchlist/tickers' ? Response.json(['NVDA']) : Response.json(body, { status }))));
const show = (lang: Lang = 'en') => render(<LanguageProvider lang={lang}><InterestingCharts /></LanguageProvider>);
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

const rest = async () => (await screen.findByText(/^Other large stocks/)).closest('details')!;

test('the largest words say how many charts stand out and how many of them are of the watchlist, and the name of the screen is small above them', async () => {
  serve(found([{ ...NVDA, own: true }, { ...NVDA, ticker: 'V', name: 'Visa' }, { ...NVDA, ticker: 'AMD', name: 'Advanced Micro Devices', strong: true }], { ownScanned: 1 }));
  show();
  await rest();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('3 charts stand out now, 1 of them in your watchlist.');
  expect(screen.getByText('3 charts')).toHaveClass('text-setup');
  expect(screen.getByText('Interesting charts')).not.toBe(screen.getByRole('heading', { level: 1 }));
});

test('a quiet day is said in the title', async () => {
  serve(found([]));
  show();
  expect(await screen.findByRole('heading', { level: 1, name: 'No chart stands out right now.' })).toBeInTheDocument();
});

test.each([
  ['en', 1, 0, '1 chart stands out now.'], ['en', 1, 1, '1 chart stands out now, in your watchlist.'], ['en', 4, 4, '4 charts stand out now, all in your watchlist.'],
  ['he', 6, 4, '6 גרפים בולטים עכשיו, 4 מהם ברשימה שלך.'], ['he', 3, 1, '3 גרפים בולטים עכשיו, אחד מהם ברשימה שלך.'],
  ['he', 1, 1, 'גרף אחד בולט עכשיו, והוא ברשימה שלך.'], ['he', 2, 2, '2 גרפים בולטים עכשיו, כולם ברשימה שלך.'], ['he', 2, 0, '2 גרפים בולטים עכשיו.'],
] as const)('the title in %s for %i charts, %i of the watchlist', (lang, count, own, sentence) => {
  expect(MESSAGES[lang].technical.shell.interesting.found(count, own).map(({ text }) => text).join('')).toBe(sentence);
});

test('other large stocks are folded under one heading with their number', async () => {
  serve(found([NVDA, { ...NVDA, ticker: 'V', name: 'Visa', group: 'momentum' }, { ...NVDA, ticker: 'AMD', name: 'Advanced Micro Devices', strong: true }]));
  show();
  const others = await rest();
  expect(others.open).toBe(false);
  expect(within(others).getByRole('heading', { level: 2 })).toHaveTextContent('Other large stocks (2)');
  expect(within(others).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Just broke out', 'Strong rise']);
  expect(within(others).queryByText('AMD')).not.toBeInTheDocument();
});

test('strong companies stand after the watchlist, and one that is in both is marked there', async () => {
  serve(found([
    NVDA, { ...NVDA, ticker: 'AMD', name: 'Advanced Micro Devices', strong: true, group: 'average' }, { ...NVDA, ticker: 'MU', name: 'Micron', strong: true },
    { ...NVDA, ticker: 'PLTR', name: 'Palantir', own: true, strong: true }, { ...NVDA, ticker: 'SOFI', name: 'SoFi', own: true },
  ], { ownScanned: 2 }));
  show();
  const [own, strong] = await screen.findAllByRole('region');
  expect(own).toHaveAccessibleName('From your watchlist');
  const [palantir, sofi] = within(own).getAllByRole('link');
  expect(palantir).toHaveTextContent('Strong company');
  expect(sofi).not.toHaveTextContent('Strong company');
  expect(strong).toHaveAccessibleName('Strong companies');
  expect(within(strong).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/technical/MU?view=setup', '/technical/AMD?view=setup']);
  expect(within(strong).getByText('Crossed the 200-day average')).toBeInTheDocument();
});

test('without a strong company that stands out, it says whether the reports are still being read, or nothing when none were', async () => {
  serve(found([NVDA], { strongChecked: 0, strongWaiting: true }));
  const first = show();
  expect(await screen.findByText(/Reading the reports/)).toBeInTheDocument();
  first.unmount();
  serve(found([NVDA]));
  const second = show();
  expect(await screen.findByText('No strong company stands out right now.')).toBeInTheDocument();
  second.unmount();
  serve(found([NVDA], { strongChecked: 0 }));
  show();
  await rest();
  expect(screen.queryByRole('region', { name: 'Strong companies' })).not.toBeInTheDocument();
});

test('what is the same for every strong rise is said once, in the heading of the group', async () => {
  serve(found([{ ...NVDA, group: 'momentum', events: [{ kind: 'momentum', risePct: 27.6, pctFromHigh: -1.3 }] }]));
  show();
  expect(within(await rest()).getByText(/above its 200-day average, which is rising/)).toBeInTheDocument();
  expect(screen.getByRole('link')).not.toHaveTextContent('200-day average');
});

test('dates in two different years carry their year', async () => {
  const touches = [{ t: Date.UTC(2025, 11, 31) / 1000, price: 209 }, { t: Date.UTC(2026, 11, 15) / 1000, price: 210 }];
  serve(found([{ ...NVDA, events: [{ kind: 'break', direction: 'up', line: { ...LINE, touches, held: 248 }, daysAgo: 0, pctAway: 1, volume: null }] }]));
  show();
  expect(await screen.findByText(/between Dec 31, 2025 and Dec 15, 2026, with no close above it for a year\./)).toBeInTheDocument();
});

test('a stock stands in its group with its price, a small chart and what happened, and opens its chart', async () => {
  serve(found([NVDA]));
  show();
  const group = await screen.findByRole('region', { name: 'Just broke out' });
  const link = within(group).getByRole('link');
  expect(link).toHaveAttribute('href', '/technical/NVDA?view=setup');
  expect(link).toHaveTextContent('NVIDIA');
  expect(within(group).getByRole('button', { name: 'Remove NVDA from watchlist' })).toBeInTheDocument();
  expect(within(link).getByText('$212.40')).toBeInTheDocument();
  expect(within(link).getByText('+3.1%')).toHaveClass('text-pos');
  expect(within(link).getByRole('img', { name: 'Closing prices of the last six months' })).toBeInTheDocument();
  expect(within(link).getByText('Broke above resistance at $210.00 on the last trading day, and is now 1.1% above it.')).toBeInTheDocument();
  expect(within(link).getByText('Rises stopped there 3 times between Aug 26 and Nov 24, with no close above it for 5 months. Volume on that day was 1.8 times its average.')).toBeInTheDocument();
  expect(within(group).getByText(/resistance that had held for at least three months/)).toBeInTheDocument();
  expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-labelledby'))).toEqual(['group-strong', 'group-breakout']);
  expect(screen.getByText(/30 stocks were checked/)).toBeInTheDocument();
});

test('while prices are on their way it says how far it is, and asks again until all are there', async () => {
  const answers = [found([NVDA], { scanned: 40, waiting: 131 }), found([NVDA, { ...NVDA, ticker: 'AMD', name: 'Advanced Micro Devices' }], { scanned: 171 })];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url === '/api/watchlist/tickers' ? [] : answers.shift())));
  vi.useFakeTimers({ shouldAdvanceTime: true });
  show();
  expect(await screen.findByText(/Checked 40 of 171 stocks/)).toBeInTheDocument();
  await vi.advanceTimersByTimeAsync(2500);
  vi.useRealTimers();
  expect(await screen.findByText('AMD')).toBeInTheDocument();
  expect(screen.queryByText(/Checked 40/)).not.toBeInTheDocument();
});

test('a stock of the watchlist stands first, with the name of its group, and only there', async () => {
  const own = { ...NVDA, own: true };
  serve(found([{ ...NVDA, ticker: 'AMD', name: 'Advanced Micro Devices' }, own], { ownScanned: 2 }));
  show();
  const [first, , second] = await screen.findAllByRole('region');
  expect(first).toHaveAccessibleName('From your watchlist');
  expect(within(first).getByRole('link')).toHaveTextContent('NVIDIA');
  expect(within(first).getByText('Breakout')).toBeInTheDocument();
  expect(second).toHaveAccessibleName('Just broke out');
  expect(within(second).getByRole('link')).toHaveTextContent('AMD');
});

test('a watchlist without anything special is said to be checked, and an empty one is not mentioned', async () => {
  serve(found([NVDA], { ownScanned: 2 }));
  const { unmount } = show();
  expect(await screen.findByText('None of your stocks stands out right now.')).toBeInTheDocument();
  unmount();
  serve(found([NVDA]));
  show();
  await screen.findByRole('region', { name: 'Just broke out' });
  expect(screen.queryByText('From your watchlist')).not.toBeInTheDocument();
});

test('many stocks without prices are counted and not named', async () => {
  serve(found([NVDA], { failed: Array.from({ length: 11 }, (_, i) => `T${i}`) }));
  show();
  expect(await screen.findByText(/No prices for 11 stocks/)).toBeInTheDocument();
});

test('it asks with the sensitivity that was chosen on the chart page', async () => {
  localStorage.setItem('tech.settings', '{"pivotStrength":8,"channelBars":60}');
  serve(found([]));
  show();
  await screen.findByText(/No chart stands out/);
  expect(fetch).toHaveBeenCalledWith('/api/technical/interesting?strength=8', undefined);
  expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes('interesting'))).toHaveLength(1);
});

const once = LINE.touches.slice(0, 1);
const SENTENCES: [SetupEvent, complete: boolean, en: string, he: string][] = [
  [{ kind: 'break', direction: 'up', line: LINE, daysAgo: 0, pctAway: 1.14, volume: null }, false,
    'Broke above resistance at $210.00 today, with the session still open, and is now 1.1% above it.Rises stopped there 3 times between Aug 26 and Nov 24, with no close above it for 5 months.',
    'פרצה את ההתנגדות ב-$210.00 היום, כשהמסחר עוד פתוח, ונמצאת עכשיו 1.1% מעליה.עליות נעצרו שם 3 פעמים, בין 26 באוג׳ ל-24 בנוב׳, ובמשך 5 חודשים לא הייתה סגירה מעליה.'],
  [{ kind: 'break', direction: 'down', line: { ...LINE, touches: LINE.touches.slice(1), held: 252, yearExtreme: true }, daysAgo: 1, pctAway: -2, volume: 1.1 }, true,
    'Broke below support at $210.00, 1 trading day ago, and is now 2.0% below it.Falls stopped there 2 times between Oct 5 and Nov 24, with no close below it for a year. The support was also the low of the year. Volume on that day was not unusual, but the fall was sharp.',
    'שברה את התמיכה ב-$210.00 לפני יום מסחר אחד, ונמצאת עכשיו 2.0% מתחתיה.ירידות נעצרו שם פעמיים, בין 5 באוק׳ ל-24 בנוב׳, ובמשך שנה לא הייתה סגירה מתחתיה. התמיכה הייתה גם שפל השנה. נפח המסחר באותו יום לא היה חריג, אבל הירידה הייתה חדה.'],
  [{ kind: 'near', side: 'above', line: { ...LINE, touches: once, yearExtreme: true }, pctAway: 1.24, recentPct: 3.5 }, true,
    '1.2% below resistance at $210.00, after rising 3.5% in five trading days.The resistance is the high of the year, from Aug 26. A close above it would be a breakout.',
    'נמצאת 1.2% מתחת להתנגדות ב-$210.00, אחרי עלייה של 3.5% בחמישה ימי מסחר.ההתנגדות היא שיא השנה, מתאריך 26 באוג׳. סגירה מעליה תהיה פריצה.'],
  [{ kind: 'near', side: 'below', line: { ...LINE, touches: [], own: true }, pctAway: -1.24, recentPct: -3.5 }, true,
    '1.2% above support at $210.00, after falling 3.5% in five trading days.The support is a line you added. A close below it would be a break of support.',
    'נמצאת 1.2% מעל התמיכה ב-$210.00, אחרי ירידה של 3.5% בחמישה ימי מסחר.התמיכה היא קו שהוספת לגרף. סגירה מתחתיה תהיה שבירה.'],
  [{ kind: 'average', direction: 'up', price: 180, daysAgo: 2, held: 63 }, true,
    'Rose above its 200-day average 2 trading days ago, after 3 months below it. The average is now at $180.00.',
    'עלתה מעל ממוצע 200 הימים לפני 2 ימי מסחר, אחרי 3 חודשים מתחתיו. הממוצע נמצא עכשיו ב-$180.00.'],
  [{ kind: 'average', direction: 'down', price: 180, daysAgo: 0, held: 42 }, true,
    'Fell below its 200-day average on the last trading day, after 2 months above it.', 'ירדה מתחת לממוצע 200 הימים ביום המסחר האחרון, אחרי חודשיים מעליו.'],
  [{ kind: 'momentum', risePct: 27.6, pctFromHigh: -1.3 }, true,
    'Up 28% in three months, and 1.3% below the highest close of the year.',
    'עלתה 28% בשלושה חודשים, ונמצאת 1.3% מתחת לשיא הסגירות של השנה.'],
  [{ kind: 'momentum', risePct: 27.6, pctFromHigh: 0 }, true, 'Up 28% in three months, to the highest close of the year.', 'עלתה 28% בשלושה חודשים, ונמצאת בשיא הסגירות של השנה.'],
  [{ kind: 'volume', ratio: 3.08, movePct: 6.2 }, true, 'Volume was 3.1 times its average, as the price rose 6.2%.', 'נפח המסחר היה פי 3.1 מהממוצע, והמחיר עלה באותו יום 6.2%.'],
  [{ kind: 'volume', ratio: 3.08, movePct: -6.2 }, false,
    'Volume was 3.1 times its average on the last finished day, as the price fell 6.2%.', 'נפח המסחר היה פי 3.1 מהממוצע ביום המסחר האחרון שהסתיים, והמחיר ירד באותו יום 6.2%.'],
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

test('the screen has no English left in Hebrew, other than names', async () => {
  const sample = sampleInteresting();
  serve(sample);
  const { container } = show('he');
  await screen.findAllByRole('link');
  const names = sample.stocks.flatMap((s) => [s.name, s.ticker]).sort((a, b) => b.length - a.length);
  const left = names.reduce((text, name) => text.replaceAll(name, ''), container.textContent!);
  expect(left).not.toMatch(/[A-Za-z]/);
});
