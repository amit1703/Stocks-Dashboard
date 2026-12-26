export const BASE_METRICS = ['revenue','costOfRevenue','grossProfit','operatingIncome','netIncome',
  'epsDiluted','sharesDiluted','operatingCashFlow','capex','rnd','sbc','cash',
  'shortTermInvestments','totalDebt','inventory','backlog'] as const;
export const DERIVED_METRICS = ['freeCashFlow','revenueGrowthYoY','revenueGrowthQoQ','grossMargin',
  'operatingMargin','netMargin','fcfMargin','capexPctRevenue','rndPctRevenue','sbcPctRevenue',
  'cashAndInvestments','inventoryGrowthYoY','pe','ps','pfcf'] as const;
export type BaseMetricId = typeof BASE_METRICS[number];
export type MetricId = BaseMetricId | typeof DERIVED_METRICS[number];
export const CARD_IDS = ['revenue','revenueGrowth','backlog','margins','earnings','freeCashFlow','capex',
  'rnd','sbc','cashDebt','shares','inventory','valuation'] as const;      // display order
export type CardId = typeof CARD_IDS[number];
export const TILE_IDS = ['revenue','grossMargin','operatingMargin','netMargin',
  'freeCashFlow','epsDiluted'] as const;                                   // display order
export type TileId = typeof TILE_IDS[number];
export type Unit = 'currency' | 'percent' | 'perShare' | 'shares' | 'ratio';
export type ChartKind = 'bar' | 'line';
export interface CardDef { id: CardId; title: string;
  series: { metric: MetricId; kind: ChartKind; axis: 'left' | 'right' }[]; }

// kind and axis per series; percent values are fractions (0.256 = 25.6%)
export const CARD_DEFS: Record<CardId, CardDef> = {
  revenue: { id: 'revenue', title: 'Revenue', series: [
    { metric: 'revenue', kind: 'bar', axis: 'left' },
  ] },
  revenueGrowth: { id: 'revenueGrowth', title: 'Revenue growth', series: [
    { metric: 'revenueGrowthYoY', kind: 'line', axis: 'left' },
    { metric: 'revenueGrowthQoQ', kind: 'line', axis: 'left' },
  ] },
  backlog: { id: 'backlog', title: 'Backlog', series: [
    { metric: 'backlog', kind: 'bar', axis: 'left' },
  ] },
  margins: { id: 'margins', title: 'Margins', series: [
    { metric: 'grossMargin', kind: 'line', axis: 'left' },
    { metric: 'operatingMargin', kind: 'line', axis: 'left' },
    { metric: 'netMargin', kind: 'line', axis: 'left' },
  ] },
  earnings: { id: 'earnings', title: 'Net income and EPS', series: [
    { metric: 'netIncome', kind: 'bar', axis: 'left' },
    { metric: 'epsDiluted', kind: 'line', axis: 'right' },
  ] },
  freeCashFlow: { id: 'freeCashFlow', title: 'Free cash flow', series: [
    { metric: 'freeCashFlow', kind: 'bar', axis: 'left' },
    { metric: 'fcfMargin', kind: 'line', axis: 'right' },
  ] },
  capex: { id: 'capex', title: 'Capex', series: [
    { metric: 'capex', kind: 'bar', axis: 'left' },
    { metric: 'capexPctRevenue', kind: 'line', axis: 'right' },
  ] },
  rnd: { id: 'rnd', title: 'R&D', series: [
    { metric: 'rnd', kind: 'bar', axis: 'left' },
    { metric: 'rndPctRevenue', kind: 'line', axis: 'right' },
  ] },
  sbc: { id: 'sbc', title: 'Stock-based compensation', series: [
    { metric: 'sbc', kind: 'bar', axis: 'left' },
    { metric: 'sbcPctRevenue', kind: 'line', axis: 'right' },
  ] },
  cashDebt: { id: 'cashDebt', title: 'Cash vs debt', series: [
    { metric: 'cashAndInvestments', kind: 'bar', axis: 'left' },
    { metric: 'totalDebt', kind: 'bar', axis: 'left' },
  ] },
  shares: { id: 'shares', title: 'Shares outstanding', series: [
    { metric: 'sharesDiluted', kind: 'bar', axis: 'left' },
  ] },
  inventory: { id: 'inventory', title: 'Inventory', series: [
    { metric: 'inventory', kind: 'bar', axis: 'left' },
    { metric: 'inventoryGrowthYoY', kind: 'line', axis: 'right' },
    { metric: 'revenueGrowthYoY', kind: 'line', axis: 'right' },
  ] },
  valuation: { id: 'valuation', title: 'Valuation', series: [
    { metric: 'pe', kind: 'bar', axis: 'left' },
    { metric: 'ps', kind: 'bar', axis: 'left' },
    { metric: 'pfcf', kind: 'bar', axis: 'left' },
  ] },
};

export const METRIC_UNITS: Record<MetricId, Unit> = {
  revenue: 'currency',
  costOfRevenue: 'currency',
  grossProfit: 'currency',
  operatingIncome: 'currency',
  netIncome: 'currency',
  epsDiluted: 'perShare',
  sharesDiluted: 'shares',
  operatingCashFlow: 'currency',
  capex: 'currency',
  rnd: 'currency',
  sbc: 'currency',
  cash: 'currency',
  shortTermInvestments: 'currency',
  totalDebt: 'currency',
  inventory: 'currency',
  backlog: 'currency',
  freeCashFlow: 'currency',
  revenueGrowthYoY: 'percent',
  revenueGrowthQoQ: 'percent',
  grossMargin: 'percent',
  operatingMargin: 'percent',
  netMargin: 'percent',
  fcfMargin: 'percent',
  capexPctRevenue: 'percent',
  rndPctRevenue: 'percent',
  sbcPctRevenue: 'percent',
  cashAndInvestments: 'currency',
  inventoryGrowthYoY: 'percent',
  pe: 'ratio',
  ps: 'ratio',
  pfcf: 'ratio',
};

export const METRIC_LABELS: Record<MetricId, string> = {
  revenue: 'Revenue',
  costOfRevenue: 'Cost of revenue',
  grossProfit: 'Gross profit',
  operatingIncome: 'Operating income',
  netIncome: 'Net income',
  epsDiluted: 'Diluted EPS',
  sharesDiluted: 'Diluted shares',
  operatingCashFlow: 'Operating cash flow',
  capex: 'Capex',
  rnd: 'R&D',
  sbc: 'Stock-based compensation',
  cash: 'Cash',
  shortTermInvestments: 'Short-term investments',
  totalDebt: 'Total debt',
  inventory: 'Inventory',
  backlog: 'Backlog',
  freeCashFlow: 'Free cash flow',
  revenueGrowthYoY: 'Revenue growth YoY',
  revenueGrowthQoQ: 'Revenue growth QoQ',
  grossMargin: 'Gross margin',
  operatingMargin: 'Operating margin',
  netMargin: 'Net margin',
  fcfMargin: 'FCF margin',
  capexPctRevenue: 'Capex as % of revenue',
  rndPctRevenue: 'R&D as % of revenue',
  sbcPctRevenue: 'SBC as % of revenue',
  cashAndInvestments: 'Cash and short-term investments',
  inventoryGrowthYoY: 'Inventory growth YoY',
  pe: 'P/E',
  ps: 'P/S',
  pfcf: 'P/FCF',
};
