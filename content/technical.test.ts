import { readdirSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { loadOverlayContent, OVERLAYS_WITH_HELP, type OverlayId } from '@/src/explain/technicalContent';
import { getGlossary } from '@/src/explain/terms';

const raw = (file: string) => readFileSync(`content/${file}`, 'utf8');
const sentences = (text: string) => text.match(/[.?!](?=\s|$)/g)?.length ?? 0;
const prose = (max: number) => z.string().refine((t) => sentences(t) >= 1 && sentences(t) <= max, { error: `must be 1 to ${max} sentences` });
const overlaySchema = z.strictObject({
  title: z.string().min(1).max(40),
  what: prose(1).refine((t) => t.length <= 160, { error: 'must fit in the popover' }),
  learnMore: z.strictObject({ definition: prose(3), calculation: prose(4), howToRead: prose(4), watchFor: prose(4), ourRule: prose(6) }),
});

const FOLDERS = ['technical', 'he/technical'];
const ALL: OverlayId[] = ['sma200d', 'sma200w', 'ema21', 'ema9', 'volumeAvg50', 'cci20', 'volumeProfile',
  'anchoredVwap', 'levels', 'trendLines', 'channel', 'volume', 'earnings'];
const NEW_TERMS = ['sma', 'ema', 'vwap', 'anchored-vwap', 'volume-profile', 'cci', 'atr', 'support', 'resistance', 'trend-line', 'channel',
  'pivot', 'candle', 'volume', 'price-level', 'price-trend', 'average-200', 'breakout', 'breakdown', 'momentum', 'overbought', 'oversold',
  'unusual-volume', 'range-52w'];

describe.each(FOLDERS)('content/%s', (folder) => {
  test('has one file for every overlay and no other', () => {
    expect(readdirSync(`content/${folder}`).sort()).toEqual(ALL.map((id) => `${id}.json`).sort());
    expect([...OVERLAYS_WITH_HELP].sort()).toEqual([...ALL].sort());
  });

  test.each(ALL)('%s.json has the shape and lengths of OverlayContent', (id) => {
    overlaySchema.parse(JSON.parse(raw(`${folder}/${id}.json`)));
  });

  // The defaults of the plan's "Global Constraints". A drawing can be judged only against the rule it follows.
  test.each<[OverlayId, string[]]>([
    ['levels', ['500', '0.5%', '25%']], ['trendLines', ['250', '10', '15%']], ['channel', ['120', '0.5']],
    ['sma200d', ['200']], ['sma200w', ['200']], ['ema21', ['21']], ['ema9', ['9']], ['cci20', ['20', '100']], ['volumeAvg50', ['50']],
    ['volumeProfile', ['160']], ['earnings', ['8-K', '2.02']],
  ])('%s states its default numbers', (id, numbers) => {
    const { ourRule } = JSON.parse(raw(`${folder}/${id}.json`)).learnMore;
    for (const number of numbers) expect(ourRule).toContain(number);
  });
});

test('gives no advice, in either language', () => {
  for (const id of ALL) {
    expect(raw(`technical/${id}.json`), id).not.toMatch(/\b(buy|sell|cheap|expensive|undervalued|overvalued|should)\b/i);
    expect(raw(`he/technical/${id}.json`), id)
      .not.toMatch(/(?<![א-ת])(לקנות|למכור|קנו|מכרו|קנייה|זול|זולה|יקר|יקרה|כדאי|מומלץ|מומלצת)(?![א-ת])/);
  }
});

test('the glossary defines the technical terms in both languages', () => {
  for (const lang of ['en', 'he'] as const) {
    expect(getGlossary(lang).map((entry) => entry.id)).toEqual(expect.arrayContaining(NEW_TERMS));
  }
});

test('the loader gives each language its own text', () => {
  expect(loadOverlayContent('cci20').what).toMatch(/[A-Za-z]/);
  expect(loadOverlayContent('cci20', 'he').what).toMatch(/[א-ת]/);
});
