import { readdirSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { BASE_METRICS, CARD_DEFS, CARD_IDS, DERIVED_METRICS, type CardId } from '@/src/contract/ids';
import type { CompanyType } from '@/src/contract/types';

const read = (file: string) => JSON.parse(readFileSync(`content/${file}`, 'utf8'));

const sentences = (text: string) => text.match(/[.?!](?=\s|$)/g)?.length ?? 0;
const prose = (min: number, max: number) => z.string().refine(
  (t) => sentences(t) >= min && sentences(t) <= max, { error: `must be ${min} to ${max} sentences` });

const cardSchema = z.strictObject({
  what: z.string().min(1).max(140),
  primaryMetric: z.enum([...BASE_METRICS, ...DERIVED_METRICS]),
  learnMore: z.strictObject({ definition: prose(1, 3), calculation: prose(1, 3), whyItMatters: prose(1, 3), watchFor: prose(1, 3) }),
  typeNotes: z.partialRecord(z.enum(['hyperscaler', 'semiconductor', 'software', 'other']), z.string().min(1)).optional(),
});
const glossarySchema = z.array(z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/), term: z.string().min(1), short: z.string().min(1).max(120), long: prose(2, 4),
}));

const PRIMARY: Record<CardId, string> = {
  revenue: 'revenue', revenueGrowth: 'revenueGrowthYoY', margins: 'grossMargin', earnings: 'netIncome',
  freeCashFlow: 'freeCashFlow', capex: 'capex', rnd: 'rndPctRevenue', sbc: 'sbcPctRevenue',
  cashDebt: 'cashAndInvestments', shares: 'sharesDiluted', inventory: 'inventory', valuation: 'pe', backlog: 'backlog',
};
const REQUIRED_NOTES: Partial<Record<CardId, CompanyType[]>> = {
  capex: ['hyperscaler', 'semiconductor'], freeCashFlow: ['hyperscaler'], sbc: ['software'],
  inventory: ['semiconductor'], rnd: ['semiconductor', 'software'], margins: ['software', 'semiconductor'],
};
const REQUIRED_TERMS = ['YoY', 'QoQ', 'TTM', 'Revenue', 'Gross margin', 'Operating margin', 'Net margin', 'Net income',
  'EPS', 'Diluted', 'Free cash flow', 'Operating cash flow', 'Capex', 'R&D', 'Stock-based compensation', 'Dilution',
  'Inventory', 'Debt', 'P/E', 'P/S', 'P/FCF', 'Fiscal year', 'Percentage point', 'GAAP', 'Stock split', 'Market cap', 'Net cash',
  'Strong company', 'SEC filing', 'VIX', 'Fear & Greed', 'AAII survey', 'S&P 500', 'Nasdaq', 'Macro', 'Bullish', 'Bearish'];

describe.each(CARD_IDS)('content/cards/%s.json', (id) => {
  test('has the shape and lengths of CardContent', () => {
    cardSchema.parse(read(`cards/${id}.json`));
  });

  test('describes a metric that its card plots', () => {
    const { primaryMetric } = read(`cards/${id}.json`);
    expect(primaryMetric).toBe(PRIMARY[id]);
    expect(CARD_DEFS[id].series.map((s) => s.metric)).toContain(primaryMetric);
  });

  test('has the required company-type notes', () => {
    expect(Object.keys(read(`cards/${id}.json`).typeNotes ?? {})).toEqual(expect.arrayContaining(REQUIRED_NOTES[id] ?? []));
  });
});

describe('content/glossary.json', () => {
  test('has the shape and lengths of the glossary', () => {
    const glossary = glossarySchema.parse(read('glossary.json'));
    const ids = glossary.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(['yoy', 'qoq', 'ttm']));
  });

  test('defines every required term', () => {
    const terms = read('glossary.json').map((g: { term: string }) => g.term);
    expect(terms).toEqual(expect.arrayContaining(REQUIRED_TERMS));
  });
});

const hebrewCardSchema = cardSchema.omit({ primaryMetric: true });
const hebrewGlossarySchema = z.array(z.strictObject({
  id: z.string(), term: z.string().min(1), match: z.array(z.string().min(1)).min(1), short: z.string().min(1).max(120), long: prose(2, 4),
  abbreviation: z.string().min(1).optional(),
}));
// In English these are entries of their own. In Hebrew the abbreviation is part of the full term.
const ENGLISH_ONLY = ['fcf', 'sbc-short'];

describe('content/he', () => {
  test.each(CARD_IDS)('cards/%s.json translates every part of the English file', (id) => {
    const hebrew = hebrewCardSchema.parse(read(`he/cards/${id}.json`));
    expect(Object.keys(hebrew.typeNotes ?? {}).sort()).toEqual(Object.keys(read(`cards/${id}.json`).typeNotes ?? {}).sort());
  });

  test('glossary.json has the same entries in the same order, and no form belongs to two of them', () => {
    const hebrew = hebrewGlossarySchema.parse(read('he/glossary.json'));
    expect(hebrew.map((g) => g.id)).toEqual(read('glossary.json').map((g: { id: string }) => g.id).filter((id: string) => !ENGLISH_ONLY.includes(id)));
    const forms = hebrew.flatMap((g) => g.match);
    expect(new Set(forms).size).toBe(forms.length);
    expect(new Set(hebrew.map((g) => g.term)).size).toBe(hebrew.length);
  });

  test('gives no advice', () => {
    for (const file of [...CARD_IDS.map((id) => `he/cards/${id}.json`), 'he/glossary.json']) {
      expect(read(file) && readFileSync(`content/${file}`, 'utf8'), file)
        .not.toMatch(/(?<![א-ת])(לקנות|למכור|קנו|מכרו|קנייה|זול|זולה|יקר|יקרה|כדאי|מומלץ|מומלצת)(?![א-ת])/);
    }
  });
});

test('no content file gives advice', () => {
  const files = [...readdirSync('content/cards').map((f) => `cards/${f}`), 'glossary.json'];
  expect(files).toHaveLength(CARD_IDS.length + 1);
  for (const file of files) {
    expect(readFileSync(`content/${file}`, 'utf8'), file)
      .not.toMatch(/\b(buy|sell|cheap|expensive|undervalued|overvalued|should)\b/i);
  }
});
