import { findTerms, getGlossary } from './terms';

const found = (text: string, lang: 'en' | 'he') => findTerms(text, lang).map((t) => [text.slice(t.start, t.end), t.id]);

test('English: first occurrence only, longest term, plurals, whole words', () => {
  expect(found('Capex rose. capex fell.', 'en')).toEqual([['Capex', 'capex']]);
  expect(found('Two gross margins, free cash flow and P/FCF.', 'en'))
    .toEqual([['gross margins', 'gross-margin'], ['free cash flow', 'free-cash-flow'], ['P/FCF', 'pfcf']]);
  expect(found('An indebted firm.', 'en')).toEqual([]);
});

test('Hebrew: with prefixes and in the definite form', () => {
  expect(found('מההכנסות נשאר תזרים המזומנים החופשי, כלומר FCF.', 'he'))
    .toEqual([['מההכנסות', 'revenue'], ['תזרים המזומנים החופשי', 'free-cash-flow']]);
  expect(found('שולי הרווח הגולמי ירדו. הרווח הגולמי עלה.', 'he'))
    .toEqual([['שולי הרווח הגולמי', 'gross-margin'], ['הרווח הגולמי', 'gross-profit']]);
});

test('Hebrew: not inside another word', () => {
  expect(found('ברחוב הראשי יש מלאים.', 'he')).toEqual([]);
});

test('a Hebrew entry names its English abbreviation, and one without an abbreviation has none', () => {
  const pe = getGlossary('he').find((g) => g.id === 'pe')!;
  expect(pe).toMatchObject({ term: 'מכפיל רווח', abbreviation: 'P/E' });
  expect(getGlossary('he').find((g) => g.id === 'revenue')).not.toHaveProperty('abbreviation');
  expect(getGlossary('en').find((g) => g.id === 'pe')).not.toHaveProperty('abbreviation');
});
