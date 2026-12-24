import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import type { CardId } from '@/src/contract/ids';
import type { CompanyPageData } from '@/src/contract/types';
import { getExplanation } from './index';

const page = (ticker: string) => structuredClone(loadSamplePage(ticker)!);
function explain(p: CompanyPageData, id: CardId, view: 'quarterly' | 'annual' = 'quarterly') {
  return getExplanation(p[view].cards.find((c) => c.id === id)!, p[view].periods, p.company, view);
}
// Sets YoY revenue growth of the last two quarters on both cards that speak about its pace.
function withGrowth(previous: number, latest: number): CompanyPageData {
  const p = page('NVDA');
  for (const card of p.quarterly.cards) {
    for (const s of card.series) {
      if (card.id === 'revenue') [s.points.at(-2)!.yoy, s.points.at(-1)!.yoy] = [previous, latest];
      if (s.metric === 'revenueGrowthYoY') [s.points.at(-2)!.value, s.points.at(-1)!.value] = [previous, latest];
    }
  }
  return p;
}

describe('getExplanation', () => {
  test.each(['revenue', 'revenueGrowth'] as const)('%s says how the pace of growth changed', (id) => {
    expect(explain(withGrowth(0.71, 1.03), id).thisPeriod).toMatch(/ Growth is speeding up\.$/);
    expect(explain(withGrowth(1.03, 0.71), id).thisPeriod).toMatch(/ Growth is slowing down\.$/);
    expect(explain(withGrowth(0.71, 0.715), id).thisPeriod).toMatch(/ Growth is steady\.$/);
  });

  test('other cards say nothing about the pace of growth', () => {
    expect(explain(page('NVDA'), 'capex').thisPeriod).not.toMatch(/Growth is/);
  });

  test('has no sentence for a card without data', () => {
    expect(explain(page('SNOW'), 'inventory').thisPeriod).toBeNull();
    expect(explain(page('TSM'), 'valuation').thisPeriod).toBeNull();
  });

  test('describes P/S when a loss leaves no P/E', () => {
    const p = page('NVDA');
    p.quarterly.cards.find((c) => c.id === 'valuation')!.series[0].points.at(-1)!.value = null;
    expect(explain(p, 'valuation').thisPeriod).toMatch(/^P\/S is /);
  });

  test('describes operating margin when gross margin is not reported', () => {
    const p = page('NVDA');
    const margins = p.quarterly.cards.find((c) => c.id === 'margins')!;
    for (const point of margins.series[0].points) point.value = null;
    expect(explain(p, 'margins').thisPeriod).toMatch(/^Operating margin was /);
  });

  test('compares the pace only with the quarter just before', () => {
    const p = withGrowth(0.71, 1.03);
    const revenue = p.quarterly.cards.find((c) => c.id === 'revenue')!;
    p.quarterly.periods.splice(-2, 1);
    revenue.series[0].points.splice(-2, 1);
    expect(explain(p, 'revenue').thisPeriod).not.toMatch(/Growth is/);
  });

  test('adds the note of the company type only where one exists', () => {
    expect(explain(page('MSFT'), 'capex').typeNote).toBeTruthy();
    const other = page('MSFT');
    other.company.companyType = 'other';
    expect(explain(other, 'capex').typeNote).toBeNull();
  });

  test('has the four learn-more parts in order', () => {
    const { learnMore } = explain(page('NVDA'), 'freeCashFlow');
    expect(learnMore.map((l) => l.heading)).toEqual(['What it is', 'How it is calculated', 'Why it matters', 'What to watch for']);
    expect(learnMore.every((l) => l.body.length > 0)).toBe(true);
  });

  test('names the period block after the view', () => {
    expect(explain(page('NVDA'), 'revenue').periodHeading).toBe('This quarter');
    expect(explain(page('NVDA'), 'revenue', 'annual').periodHeading).toBe('This year');
  });

  test.each(SAMPLE_TICKERS)('%s: every card is explained without advice', (ticker) => {
    const p = page(ticker);
    for (const view of ['quarterly', 'annual'] as const) {
      for (const card of p[view].cards) {
        const e = getExplanation(card, p[view].periods, p.company, view);
        expect(e.what).not.toBe('');
        expect(JSON.stringify(e)).not.toMatch(/\b(buy|sell|cheap|expensive|undervalued|overvalued|should)\b|NaN|undefined/i);
      }
    }
  });
});
