// Generates fixtures/pages/<TICKER>.json: invented but internally consistent numbers for six companies.
// Deterministic and offline. Run with `npm run fixtures:pages`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatCalendarLabel } from '../src/contract/format';
import { CARD_DEFS, CARD_IDS, METRIC_UNITS, TILE_IDS, type BaseMetricId, type CardId, type MetricId } from '../src/contract/ids';
import { companyPageDataSchema } from '../src/contract/schema';
import type { CardData, CompanyPageData, CompanyType, DataPoint, Notice, Period, Series, ViewData } from '../src/contract/types';

type Quarter = 1 | 2 | 3 | 4;
type Range = [from: number, to: number]; // value in the oldest and in the latest quarter

interface Profile {
  ticker: string; name: string; cik: string; currency: string; companyType: CompanyType;
  fyEndMonth: number;
  /** Weekday (0 = Sunday) of a 52/53-week year that ends on the last such day of the month. */
  fyEndWeekday?: number;
  latest: { fiscalYear: number; quarter: Quarter };
  /** Either explicit quarters, oldest first, or a latest value with average growth per quarter by fiscal year. */
  revenue: { quarters: number[] } | { latest: number; growth: number[] };
  grossMargin: Range; operatingMargin: Range; netMargin: Range; ocfMargin: Range;
  capex: Range; rnd: Range; sbc: Range;       // as a share of revenue
  cash: Range; investments: Range; debt: Range; inventory: Range | null;   // as a multiple of quarterly revenue
  shares: Range;
  lossQuarter?: string;
  /** Quarters before this one are left out of the quarterly view and of its changes. */
  firstQuarter?: string;
  splitAdjusted?: string[];
  isForeignFiler?: boolean;
  price?: number;
  notices?: Notice[];
}

const QUARTERS_SHOWN = 20;
const YEARS_SHOWN = 5;

const PROFILES: Profile[] = [
  {
    ticker: 'NVDA', name: 'NVIDIA Corp', cik: '0001045810', currency: 'USD', companyType: 'semiconductor',
    fyEndMonth: 1, fyEndWeekday: 0, latest: { fiscalYear: 2027, quarter: 3 },
    revenue: { latest: 115_844_000_000, growth: [0.12, 0.11, -0.05, 0.38, 0.15, 0.13, 0.19] },
    grossMargin: [0.63, 0.745], operatingMargin: [0.3, 0.64], netMargin: [0.27, 0.56], ocfMargin: [0.35, 0.6],
    capex: [0.05, 0.03], rnd: [0.22, 0.05], sbc: [0.1, 0.016],
    cash: [0.5, 0.15], investments: [2, 0.5], debt: [1.3, 0.09], inventory: [0.4, 0.2],
    shares: [25_200_000_000, 24_400_000_000], splitAdjusted: ['FY2022-Q4', 'FY2023-Q1'], price: 212.4,
  },
  {
    ticker: 'MSFT', name: 'Microsoft Corp', cik: '0000789019', currency: 'USD', companyType: 'hyperscaler',
    fyEndMonth: 6, latest: { fiscalYear: 2027, quarter: 1 },
    revenue: { latest: 90_300_000_000, growth: [0.045, 0.04, 0.018, 0.038, 0.037, 0.04, 0.036] },
    grossMargin: [0.68, 0.69], operatingMargin: [0.4, 0.47], netMargin: [0.34, 0.37], ocfMargin: [0.45, 0.52],
    capex: [0.12, 0.38], rnd: [0.125, 0.11], sbc: [0.036, 0.037],
    cash: [0.35, 0.36], investments: [2.6, 0.8], debt: [1.6, 0.6], inventory: [0.05, 0.013],
    shares: [7_610_000_000, 7_450_000_000], price: 512.75,
  },
  {
    ticker: 'AMD', name: 'Advanced Micro Devices', cik: '0000002488', currency: 'USD', companyType: 'semiconductor',
    fyEndMonth: 12, fyEndWeekday: 6, latest: { fiscalYear: 2026, quarter: 3 },
    revenue: { latest: 11_600_000_000, growth: [0.1, 0.11, 0.03, 0.025, 0.055, 0.08, 0.075] },
    grossMargin: [0.46, 0.53], operatingMargin: [0.18, 0.14], netMargin: [0.17, 0.13], ocfMargin: [0.2, 0.24],
    capex: [0.02, 0.025], rnd: [0.17, 0.22], sbc: [0.03, 0.045],
    cash: [0.6, 0.45], investments: [0.3, 0.35], debt: [0.1, 0.28], inventory: [0.45, 0.72],
    shares: [1_225_000_000, 1_640_000_000], lossQuarter: 'FY2023-Q1',
  },
  {
    ticker: 'SNOW', name: 'Snowflake Inc', cik: '0001640147', currency: 'USD', companyType: 'software',
    fyEndMonth: 1, latest: { fiscalYear: 2027, quarter: 3 },
    revenue: { latest: 1_540_000_000, growth: [0.22, 0.19, 0.12, 0.075, 0.065, 0.066, 0.062] },
    grossMargin: [0.6, 0.67], operatingMargin: [-0.6, -0.22], netMargin: [-0.55, -0.2], ocfMargin: [0.1, 0.24],
    capex: [0.03, 0.02], rnd: [0.38, 0.41], sbc: [0.5, 0.34],
    cash: [2.5, 1.7], investments: [8, 1.2], debt: [0, 1.45], inventory: null,
    shares: [295_000_000, 342_000_000],
  },
  {
    ticker: 'NBIS', name: 'Nebius Group N.V.', cik: '0001513845', currency: 'USD', companyType: 'hyperscaler',
    fyEndMonth: 12, latest: { fiscalYear: 2026, quarter: 3 }, firstQuarter: 'FY2024-Q3',
    revenue: { quarters: [
      15_000_000, 22_500_000, 35_000_000, 45_000_000, // FY2024: 117.5M
      55_300_000, 105_100_000, 146_100_000, 223_300_000, // FY2025: 529.8M
      399_000_000, 645_000_000, 980_800_000,
    ] },
    grossMargin: [0.4, 0.71], operatingMargin: [-2.4, -0.12], netMargin: [-2.1, -0.18], ocfMargin: [-1.5, 0.45],
    capex: [6, 3.2], rnd: [0.9, 0.06], sbc: [0.4, 0.05],
    cash: [50, 6], investments: [0, 0.5], debt: [0.2, 8], inventory: null,
    shares: [200_000_000, 262_000_000], isForeignFiler: true,
    notices: [{ level: 'info', text: 'Figures before the mid-2024 separation from Yandex describe a different business and are hidden.' }],
  },
  {
    ticker: 'TSM', name: 'Taiwan Semiconductor', cik: '0001046179', currency: 'TWD', companyType: 'semiconductor',
    fyEndMonth: 12, latest: { fiscalYear: 2026, quarter: 3 },
    revenue: { latest: 1_270_000_000_000, growth: [0.05, 0.09, 0.01, 0.075, 0.065, 0.075, 0.07] },
    grossMargin: [0.52, 0.63], operatingMargin: [0.41, 0.53], netMargin: [0.37, 0.46], ocfMargin: [0.6, 0.62],
    capex: [0.48, 0.32], rnd: [0.08, 0.063], sbc: [0.001, 0.002],
    cash: [2.2, 2.4], investments: [0.3, 0.25], debt: [1.3, 0.75], inventory: [0.45, 0.24],
    shares: [25_930_000_000, 25_930_000_000], isForeignFiler: true,
  },
];

// ---- deterministic noise -------------------------------------------------------------------------

function createRandom(seedText: string): () => number {
  let seed = [...seedText].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  return () => { // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- fiscal calendar -----------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function fiscalYearEnd({ fyEndMonth, fyEndWeekday }: Profile, fiscalYear: number): number {
  const monthEnd = Date.UTC(fiscalYear, fyEndMonth, 0);
  if (fyEndWeekday === undefined) return monthEnd;
  return monthEnd - ((new Date(monthEnd).getUTCDay() - fyEndWeekday + 7) % 7) * DAY_MS;
}

function quarterEnd(profile: Profile, fiscalYear: number, quarter: number): number {
  if (quarter === 0) return fiscalYearEnd(profile, fiscalYear - 1);
  if (quarter === 4) return fiscalYearEnd(profile, fiscalYear);
  if (profile.fyEndWeekday !== undefined) return fiscalYearEnd(profile, fiscalYear - 1) + quarter * 91 * DAY_MS;
  return Date.UTC(fiscalYear, profile.fyEndMonth - 3 * (4 - quarter), 0);
}

function makePeriod(profile: Profile, fiscalYear: number, quarter: Quarter | null): Period {
  const start = iso(quarterEnd(profile, fiscalYear, quarter === null ? 0 : quarter - 1) + DAY_MS);
  const end = iso(quarterEnd(profile, fiscalYear, quarter ?? 4));
  const shortYear = `FY${String(fiscalYear % 100).padStart(2, '0')}`;
  return {
    key: quarter === null ? `FY${fiscalYear}` : `FY${fiscalYear}-Q${quarter}`,
    fiscalYear, fiscalQuarter: quarter,
    label: quarter === null ? shortYear : `Q${quarter} ${shortYear}`,
    start, end, calendarLabel: formatCalendarLabel(start, end),
  };
}

// ---- figures -------------------------------------------------------------------------------------

type Figures = Record<BaseMetricId, number | null>;
interface Row { period: Period; figures: Figures }

function quarterlyRevenue(profile: Profile, periods: Period[], random: () => number): number[] {
  if ('quarters' in profile.revenue) return profile.revenue.quarters;
  const { latest, growth } = profile.revenue;
  const firstYear = periods[0].fiscalYear;
  const result = [latest];
  for (let i = periods.length - 1; i > 0; i--) {
    const rate = growth[periods[i].fiscalYear - firstYear] + (random() - 0.5) * 0.03;
    result.unshift(result[0] / (1 + rate));
  }
  return result.map((v) => Math.round(v / 1e6) * 1e6);
}

function makeQuarters(profile: Profile): Row[] {
  const random = createRandom(profile.ticker);
  const { fiscalYear: lastYear, quarter: lastQuarter } = profile.latest;
  const count = 'quarters' in profile.revenue
    ? profile.revenue.quarters.length
    : (profile.revenue.growth.length - 1) * 4 + lastQuarter;
  const periods = Array.from({ length: count }, (_, i) => {
    const index = lastYear * 4 + lastQuarter - 1 - (count - 1 - i);
    return makePeriod(profile, Math.floor(index / 4), ((index % 4) + 1) as Quarter);
  });
  const revenues = quarterlyRevenue(profile, periods, random);

  return periods.map((period, i) => {
    const revenue = revenues[i];
    const progress = i / (count - 1);
    const at = ([from, to]: Range, noise = 0.04) =>
      (from + (to - from) * progress) * (1 + (random() - 0.5) * noise);
    const money = (range: Range) => Math.round((revenue * at(range)) / 1e5) * 1e5;

    const grossProfit = money(profile.grossMargin);
    const netIncome = money(profile.netMargin) * (period.key === profile.lossQuarter ? -0.15 : 1);
    const sharesDiluted = Math.round(at(profile.shares, 0.002) / 1e6) * 1e6;
    return {
      period,
      figures: {
        revenue, grossProfit, netIncome, sharesDiluted,
        costOfRevenue: revenue - grossProfit,
        operatingIncome: money(profile.operatingMargin),
        epsDiluted: perShare(netIncome, sharesDiluted),
        operatingCashFlow: money(profile.ocfMargin),
        capex: money(profile.capex), rnd: money(profile.rnd), sbc: money(profile.sbc),
        cash: money(profile.cash), shortTermInvestments: money(profile.investments),
        totalDebt: money(profile.debt),
        inventory: profile.inventory && money(profile.inventory),
      },
    };
  });
}

const perShare = (amount: number, shares: number) => Math.round((amount / shares) * 100) / 100;

const FLOWS = ['revenue', 'costOfRevenue', 'grossProfit', 'operatingIncome', 'netIncome', 'operatingCashFlow',
  'capex', 'rnd', 'sbc'] as const;

function makeYears(profile: Profile, quarters: Row[]): Row[] {
  const rows: Row[] = [];
  for (const { period } of quarters) {
    if (period.fiscalQuarter !== 4) continue;
    const parts = quarters.filter((q) => q.period.fiscalYear === period.fiscalYear);
    const figures = { ...parts[3].figures }; // balance-sheet figures are those of the last quarter
    for (const metric of FLOWS) figures[metric] = sum(parts, metric);
    figures.sharesDiluted = Math.round(sum(parts, 'sharesDiluted') / 4 / 1e6) * 1e6;
    figures.epsDiluted = perShare(figures.netIncome!, figures.sharesDiluted);
    rows.push({ period: makePeriod(profile, period.fiscalYear, null), figures });
  }
  return rows;
}

const sum = (rows: Row[], metric: BaseMetricId) => rows.reduce((total, r) => total + r.figures[metric]!, 0);

// ---- view ----------------------------------------------------------------------------------------

type Values = (number | null)[];

function growth(values: Values, back: number): Values {
  return values.map((v, i) => {
    const previous = values[i - back] ?? null;
    return v === null || previous === null || previous <= 0 ? null : v / previous - 1;
  });
}

function difference(values: Values, back: number): Values {
  return values.map((v, i) => {
    const previous = values[i - back] ?? null;
    return v === null || previous === null ? null : v - previous;
  });
}

function metricValues(rows: Row[], isAnnual: boolean): Record<Exclude<MetricId, 'pe' | 'ps' | 'pfcf'>, Values> {
  const base = Object.fromEntries((Object.keys(rows[0].figures) as BaseMetricId[])
    .map((m) => [m, rows.map((r) => r.figures[m])])) as Record<BaseMetricId, Values>;
  const combine = (a: Values, b: Values, f: (x: number, y: number) => number): Values =>
    a.map((x, i) => { const y = b[i]; return x === null || y === null ? null : f(x, y); });
  const ofRevenue = (values: Values) => combine(values, base.revenue, (x, r) => x / r);
  const freeCashFlow = combine(base.operatingCashFlow, base.capex, (x, y) => x - y);
  const yearBack = isAnnual ? 1 : 4;
  return {
    ...base, freeCashFlow,
    revenueGrowthYoY: growth(base.revenue, yearBack),
    revenueGrowthQoQ: isAnnual ? rows.map(() => null) : growth(base.revenue, 1),
    grossMargin: ofRevenue(base.grossProfit), operatingMargin: ofRevenue(base.operatingIncome),
    netMargin: ofRevenue(base.netIncome), fcfMargin: ofRevenue(freeCashFlow),
    capexPctRevenue: ofRevenue(base.capex), rndPctRevenue: ofRevenue(base.rnd), sbcPctRevenue: ofRevenue(base.sbc),
    cashAndInvestments: combine(base.cash, base.shortTermInvestments, (x, y) => x + y),
    inventoryGrowthYoY: growth(base.inventory, yearBack),
  };
}

function valuation(profile: Profile, quarters: Row[]): Record<'pe' | 'ps' | 'pfcf', number | null> {
  if (profile.price === undefined) return { pe: null, ps: null, pfcf: null };
  const year = quarters.slice(-4);
  const marketCap = profile.price * year[3].figures.sharesDiluted!;
  const eps = sum(year, 'epsDiluted');
  const cashFlow = sum(year, 'operatingCashFlow') - sum(year, 'capex');
  return {
    pe: eps > 0 ? profile.price / eps : null,
    ps: marketCap / sum(year, 'revenue'),
    pfcf: cashFlow > 0 ? marketCap / cashFlow : null,
  };
}

const hasGap = (s: Series) => s.points.some((p) => p.value === null) && s.points.some((p) => p.value !== null);

function availability(profile: Profile, id: CardId, series: Series[], periods: Period[]): Pick<CardData, 'status' | 'note'> {
  if (id === 'valuation') {
    if (profile.currency !== 'USD') return { status: 'unavailable', note: 'Valuation is hidden for companies that do not report in US dollars.' };
    if (profile.price === undefined) return { status: 'unavailable', note: 'Add a Finnhub API key to see valuation.' };
    return { status: 'ok' };
  }
  if (id === 'inventory' && !profile.inventory) return { status: 'notReported' };
  const gaps = series.filter(hasGap);
  if (gaps.length === 0) return { status: 'ok' };
  const complete = periods.filter((_, i) => gaps.every((s) => s.points[i].value !== null));
  const [first, last] = [complete[0].label, complete.at(-1)!.label];
  const span = first === last ? `for ${first}` : `from ${first} to ${last}`;
  return { status: 'partial', note: `Complete data is available ${span} only.` };
}

function makeView(profile: Profile, rows: Row[], quarters: Row[], isAnnual: boolean): ViewData {
  const firstShown = Math.max(0, rows.length - (isAnnual ? YEARS_SHOWN : QUARTERS_SHOWN));
  const periods = rows.slice(firstShown).map((r) => r.period);
  const history = metricValues(rows, isAnnual);
  const multiples = valuation(profile, quarters);

  const makeSeries = (metric: MetricId): Series => {
    const unit = METRIC_UNITS[metric];
    const common = { metric, unit, changeUnit: unit === 'percent' ? 'pp' as const : 'pct' as const };
    if (metric === 'pe' || metric === 'ps' || metric === 'pfcf') {
      return { ...common, points: periods.map((p, i) => ({
        period: p.key, value: i === periods.length - 1 ? multiples[metric] : null, qoq: null, yoy: null, source: 'sample' })) };
    }
    const change = unit === 'percent' ? difference : growth;
    const values = history[metric];
    const qoq = isAnnual ? values.map(() => null) : change(values, 1);
    const yoy = change(values, isAnnual ? 1 : 4);
    const points = rows.map((r, i): DataPoint => ({
      period: r.period.key, value: values[i], qoq: qoq[i], yoy: yoy[i], source: 'sample',
      ...((metric === 'sharesDiluted' || metric === 'epsDiluted') && profile.splitAdjusted?.includes(r.period.key)
        ? { flags: ['splitAdjusted' as const] } : {}),
    }));
    return { ...common, points: points.slice(firstShown) };
  };

  const cards = CARD_IDS.map((id): CardData => {
    const series = CARD_DEFS[id].series.map((s) => makeSeries(s.metric));
    const { status, note } = availability(profile, id, series, periods);
    const isEmpty = status === 'notReported' || status === 'unavailable';
    return {
      id, status, ...(note ? { note } : {}), sourceLabel: 'Sample data',
      series: isEmpty
        ? series.map((s) => ({ ...s, points: s.points.map((p) => ({ period: p.period, value: null, qoq: null, yoy: null, source: p.source })) }))
        : series,
    };
  });

  const tiles = TILE_IDS.map((metric) => {
    const { unit, changeUnit, points } = makeSeries(metric);
    const { value, qoq, yoy, period } = points.at(-1)!;
    return { id: metric, metric, unit, changeUnit, value, qoq, yoy, period };
  });

  return { periods, tiles, cards };
}

function makePage(profile: Profile): CompanyPageData {
  const all = makeQuarters(profile);
  const shown = all.slice(Math.max(0, all.findIndex((q) => q.period.key === profile.firstQuarter)));
  const years = makeYears(profile, all);
  const { ticker, name, cik, currency, companyType } = profile;
  return {
    company: { ticker, name, cik, currency, companyType, fiscalYearEndMonth: profile.fyEndMonth,
      isForeignFiler: profile.isForeignFiler ?? false },
    price: profile.price === undefined ? null
      : { value: profile.price, currency: 'USD', asOf: '2026-12-23T21:00:00.000Z', source: 'sample' },
    quarterly: makeView(profile, shown, shown, false),
    annual: makeView(profile, years, shown, true),
    notices: profile.notices ?? [],
    fetchedAt: '2026-12-24T00:00:00.000Z',
  };
}

const outDir = fileURLToPath(new URL('../fixtures/pages/', import.meta.url));
mkdirSync(outDir, { recursive: true });
for (const profile of PROFILES) {
  const page = companyPageDataSchema.parse(makePage(profile));
  writeFileSync(`${outDir}${profile.ticker}.json`, JSON.stringify(page) + '\n');
  console.log(`${profile.ticker}: ${page.quarterly.periods.length} quarters, ${page.annual.periods.length} years`);
}
