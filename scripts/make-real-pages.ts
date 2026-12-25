// Generates fixtures/pages/<TICKER>.json by running the real pipeline on the recorded SEC facts and the
// files in data/. Offline. Only the prices, marked as `sample`, and the days of the next reports are made up. Run with `npm run fixtures:pages`.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sampleCandles } from '../fixtures/technical/sampleCandles';
import { companyPageDataSchema } from '../src/contract/schema';
import type { NextReport } from '../src/contract/types';
import { assemblePage } from '../src/server/assemble';
import { priceOf } from '../src/server/prices';
import { createManualSource } from '../src/sources/manual';
import { parseCompanyFacts } from '../src/sources/sec/parse';
import { getOverride } from '../src/store/overrides';

interface Sample { ticker: string; name: string; cik: string; sic: string; hasPrice?: boolean; nextReport: NextReport }
// AMD, SNOW and NBIS have no price, to show what the page looks like without one.
const SAMPLES: Sample[] = [
  { ticker: 'NVDA', name: 'NVIDIA Corp', cik: '0001045810', sic: '3674', hasPrice: true, nextReport: { date: '2027-02-24', estimated: true } },
  { ticker: 'MSFT', name: 'Microsoft Corp', cik: '0000789019', sic: '7372', hasPrice: true, nextReport: { date: '2027-01-27', estimated: false } },
  { ticker: 'AMD', name: 'Advanced Micro Devices', cik: '0000002488', sic: '3674', nextReport: { date: '2027-02-02', estimated: false } },
  { ticker: 'SNOW', name: 'Snowflake Inc', cik: '0001640147', sic: '7372', nextReport: { date: '2027-02-24', estimated: true } },
  { ticker: 'NBIS', name: 'Nebius Group N.V.', cik: '0001513845', sic: '7370', nextReport: { date: '2027-02-11', estimated: false } },
  { ticker: 'TSM', name: 'Taiwan Semiconductor', cik: '0001046179', sic: '3674', nextReport: { date: '2027-01-21', estimated: false } },
];

const path = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

async function main() {
  const manual = createManualSource(fileURLToPath(new URL('../data/manual-quarters', import.meta.url)));
  for (const { hasPrice, nextReport, ...company } of SAMPLES) {
    const foreignQuarterFacts = await manual.fetchFacts(company);
    const page = companyPageDataSchema.parse(assemblePage({
      ...company,
      secFacts: parseCompanyFacts(JSON.parse(readFileSync(path(`sec/${company.ticker}.json`), 'utf8'))),
      foreignQuarterFacts,
      foreignSource: foreignQuarterFacts.length > 0 ? 'manual' : null,
      quote: hasPrice ? priceOf(sampleCandles(company.ticker)!) : null,
      nextReport,
      override: getOverride(company.ticker),
      now: new Date('2026-12-24T00:00:00.000Z'),
    }));
    writeFileSync(path(`pages/${company.ticker}.json`), JSON.stringify(page) + '\n');
    console.log(`${company.ticker}: ${page.quarterly.periods.length} quarters, ${page.annual.periods.length} years`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
