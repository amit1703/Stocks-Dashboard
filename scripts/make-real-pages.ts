// Generates fixtures/pages/<TICKER>.json by running the real pipeline on the recorded SEC facts and the
// files in data/. Offline. Only the prices are made up, and marked as `sample`. Run with `npm run fixtures:pages`.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { companyPageDataSchema } from '../src/contract/schema';
import { assemblePage } from '../src/server/assemble';
import { createManualSource } from '../src/sources/manual';
import { parseCompanyFacts } from '../src/sources/sec/parse';
import { getOverride } from '../src/store/overrides';

interface Sample { ticker: string; name: string; cik: string; sic: string; price?: number }
// AMD, SNOW and NBIS have no price, to show what the page looks like without one.
const SAMPLES: Sample[] = [
  { ticker: 'NVDA', name: 'NVIDIA Corp', cik: '0001045810', sic: '3674', price: 212.4 },
  { ticker: 'MSFT', name: 'Microsoft Corp', cik: '0000789019', sic: '7372', price: 512.75 },
  { ticker: 'AMD', name: 'Advanced Micro Devices', cik: '0000002488', sic: '3674' },
  { ticker: 'SNOW', name: 'Snowflake Inc', cik: '0001640147', sic: '7372' },
  { ticker: 'NBIS', name: 'Nebius Group N.V.', cik: '0001513845', sic: '7370' },
  { ticker: 'TSM', name: 'Taiwan Semiconductor', cik: '0001046179', sic: '3674' },
];

const path = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

async function main() {
  const manual = createManualSource(fileURLToPath(new URL('../data/manual-quarters', import.meta.url)));
  for (const { price, ...company } of SAMPLES) {
    const foreignQuarterFacts = await manual.fetchFacts(company);
    const page = companyPageDataSchema.parse(assemblePage({
      ...company,
      secFacts: parseCompanyFacts(JSON.parse(readFileSync(path(`sec/${company.ticker}.json`), 'utf8'))),
      foreignQuarterFacts,
      foreignSource: foreignQuarterFacts.length > 0 ? 'manual' : null,
      quote: price === undefined ? null : { value: price, currency: 'USD', asOf: '2026-12-23T21:00:00.000Z', source: 'sample' },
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
