// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import nbis from '@/data/manual-quarters/NBIS.json';
import { createManualSource } from './index';

const company = { ticker: 'NBIS', cik: '0001513845' };
const QUARTER_ENDS = ['2024-09-30', '2024-12-31', '2025-03-31', '2025-06-30', '2025-09-30', '2025-12-31',
  '2026-03-31', '2026-06-30', '2026-09-30'];

describe('the Nebius file', () => {
  const load = () => createManualSource().fetchFacts(company);

  test('has revenue for every quarter from 2024 Q3 to 2026 Q3, in order', async () => {
    const revenue = (await load()).filter((f) => f.metric === 'revenue');
    expect(revenue.map((f) => f.end)).toEqual(QUARTER_ENDS);
    expect(revenue[0]).toMatchObject({ start: '2024-07-01', form: '6-K', source: 'manual', currency: 'USD' });
    expect(revenue.at(-1)?.value).toBe(980_800_000);
  });

  // The annual figures are the ones the SEC publishes from the 2025 20-F, for continuing operations.
  test.each([
    ['revenue', 529_800_000], ['costOfRevenue', 166_200_000], ['operatingIncome', -611_700_000],
    ['netIncome', 9_800_000], ['operatingCashFlow', 401_900_000], ['capex', 4_066_000_000],
    ['rnd', 177_300_000], ['sbc', 83_200_000],
  ])('the 2025 quarters of %s add up to the annual figure', async (metric, annual) => {
    const quarters = (await load()).filter((f) => f.metric === metric && f.end.startsWith('2025'));
    expect(quarters).toHaveLength(4);
    const sum = quarters.reduce((total, f) => total + f.value, 0);
    expect(Math.abs(sum - annual)).toBeLessThanOrEqual(200_000); // the releases round to 0.1 million
  });

  test('every fact is manual, and every source is an SEC page', async () => {
    expect((await load()).every((f) => f.source === 'manual')).toBe(true);
    const urls = nbis.quarters.flatMap((q) => [q.url, ...(q.otherSources ?? []).map((s) => s.url)]);
    expect(urls.every((url) => url.startsWith('https://www.sec.gov/'))).toBe(true);
  });
});

test('balance sheet and share facts have the right shape', async () => {
  const facts = await createManualSource().fetchFacts(company);
  expect(facts.find((f) => f.metric === 'cash')).toMatchObject({ start: null, end: '2024-09-30', currency: 'USD' });
  expect(facts.find((f) => f.metric === 'sharesDiluted')).toMatchObject({ start: '2024-07-01', currency: null });
});

test('a figure taken from another filing carries the date of that filing', async () => {
  const facts = await createManualSource().fetchFacts(company);
  const filed = (metric: string) => facts.find((f) => f.metric === metric && f.end === '2025-12-31')?.filed;
  expect(filed('revenue')).toBe('2026-02-12');
  expect(filed('netIncome')).toBe('2026-04-30');
});

test('a company without a file has no facts, and a ticker cannot leave the folder', async () => {
  const source = createManualSource();
  expect(await source.fetchFacts({ ticker: 'NVDA', cik: '0001045810' })).toEqual([]);
  expect(await source.fetchFacts({ ticker: '../overrides', cik: '0' })).toEqual([]);
});

test('a file with a misspelled metric or a date that is not a quarter end is rejected', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'manual-'));
  const quarter = { end: '2025-03-31', filed: '2025-05-20', url: 'https://www.sec.gov/x', values: { revenue: 1 } };
  const write = (q: object) => writeFileSync(join(dir, 'BAD.json'),
    JSON.stringify({ ticker: 'BAD', currency: 'USD', source: 'test', quarters: [q] }));
  const load = () => createManualSource(dir).fetchFacts({ ticker: 'BAD', cik: '1' });
  try {
    write(quarter);
    await expect(load()).resolves.toHaveLength(1);
    write({ ...quarter, values: { revenu: 1 } });
    await expect(load()).rejects.toThrow();
    write({ ...quarter, end: '2025-03-30' });
    await expect(load()).rejects.toThrow();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
