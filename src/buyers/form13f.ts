import { XMLParser } from 'fast-xml-parser';
import type { FundReport, Holding, Move, Position } from './types';

const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, removeNSPrefix: true, isArray: (name) => name === 'infoTable' });

/** The shares of a 13F, one row for each security. Bonds are left out, and options are only named: they are no shares, and one can bet on a fall. */
export function parseHoldings(xml: string): Pick<FundReport, 'holdings' | 'options'> {
  const table = parser.parse(xml)?.informationTable;
  if (table === undefined) throw new Error('The answer is not a table of holdings');
  const holdings: Holding[] = [];
  const options = new Set<string>();
  for (const row of (table.infoTable ?? []) as Record<string, unknown>[]) {
    const amount = (row.shrsOrPrnAmt ?? {}) as Record<string, unknown>;
    const [shares, value] = [Number(amount.sshPrnamt), Number(row.value)];
    if (row.putCall) options.add(String(row.nameOfIssuer).trim());
    if (row.putCall || amount.sshPrnamtType !== 'SH' || !(shares > 0) || !Number.isFinite(value)) continue;
    holdings.push({ cusip: String(row.cusip).trim().toUpperCase(), name: String(row.nameOfIssuer).trim(), title: String(row.titleOfClass ?? '').trim(), shares, value });
  }
  return { holdings: inDollars(merge(holdings)), options: [...options] };
}

/** Since 2023 the values are in dollars, but some funds still write thousands. Then most shares would cost less than a dollar. */
function inDollars(holdings: Holding[]): Holding[] {
  const prices = holdings.map(({ shares, value }) => value / shares).sort((a, b) => a - b);
  return (prices[Math.floor(prices.length / 2)] ?? 1) < 1 ? holdings.map((holding) => ({ ...holding, value: holding.value * 1000 })) : holdings;
}

/** What an amendment is, from the primary_doc.xml of a 13F-HR/A: it replaces the report, or adds holdings that were left out of it. */
export const addsHoldings = (primaryDoc: string): boolean => /<(\w+:)?amendmentType>\s*NEW HOLDINGS/i.test(primaryDoc);

/** Holdings of the same security in one row. */
export function merge(...lists: Holding[][]): Holding[] {
  const merged = new Map<string, Holding>();
  for (const holding of lists.flat()) {
    const known = merged.get(holding.cusip);
    merged.set(holding.cusip, known ? { ...known, shares: known.shares + holding.shares, value: known.value + holding.value } : holding);
  }
  return [...merged.values()];
}

const SPLITS = [2, 3, 4, 5, 8, 10, 15, 20, 25, 30, 50];
const isNear = (value: number, target: number) => value >= target * 0.7 && value <= target * 1.4;

/**
 * How many shares one share of the quarter before became. A 13F does not mention a split, but after one the shares
 * multiply while the price of each falls as much.
 */
function splitBetween(before: Pick<Holding, 'shares' | 'value'>, now: Pick<Holding, 'shares' | 'value'>): number {
  const shares = now.shares / before.shares;
  const price = (now.value / now.shares) / (before.value / before.shares);
  const fits = SPLITS.flatMap((n) => [n, 1 / n]).filter((n) => isNear(shares, n) && isNear(price, 1 / n));
  return fits.sort((a, b) => Math.abs(Math.log(price * a)) - Math.abs(Math.log(price * b)))[0] ?? 1;
}

const SAME = 0.01; // a change this small is no decision

type Amount = Pick<Holding, 'shares' | 'value'>;

export function compare(before: Amount | undefined, now: Amount | undefined): { move: Move; change: number | null } {
  if (!before) return { move: 'new', change: null };
  if (!now) return { move: 'sold', change: null };
  const change = now.shares / (before.shares * splitBetween(before, now)) - 1;
  return { move: Math.abs(change) < SAME ? 'same' : change > 0 ? 'added' : 'reduced', change };
}

// How the official list of the 13F shortens words, against how companies write them.
const WORDS: Record<string, string> = {
  FINL: 'FINANCIAL', HLDGS: 'HOLDINGS', HLDG: 'HOLDINGS', HOLDING: 'HOLDINGS', MFG: 'MANUFACTURING', INTL: 'INTERNATIONAL', SVCS: 'SERVICES', SVC: 'SERVICES',
  GRP: 'GROUP', BK: 'BANK', AMER: 'AMERICA', TECHNOLOGY: 'TECHNOLOGIES', TECH: 'TECHNOLOGIES', PETE: 'PETROLEUM', LABS: 'LABORATORIES', SYS: 'SYSTEMS',
  COMMUNICATIONS: 'COMM', COMMUNICATION: 'COMM', PHARMACEUTICALS: 'PHARMA', PHARMACEUTICAL: 'PHARMA', MTRS: 'MOTORS', MATLS: 'MATERIALS', NATL: 'NATIONAL', ELEC: 'ELECTRIC', INDS: 'INDUSTRIES',
  PPTYS: 'PROPERTIES', RES: 'RESOURCES', ENTMT: 'ENTERTAINMENT', PLATFORM: 'PLATFORMS', SOLUTION: 'SOLUTIONS', STORES: 'STORE', CTLS: 'CONTROLS', MKTS: 'MARKETS', MKT: 'MARKET', PWR: 'POWER', PAC: 'PACIFIC', HLDNGS: 'HOLDINGS', TECHN: 'TECHNOLOGIES', MNG: 'MINING', MGMT: 'MANAGEMENT', STA: 'STATION',
  INSTRS: 'INSTRUMENTS',
};
const ENDINGS = new Set(['INC', 'INCORPORATED', 'CORP', 'CORPORATION', 'CO', 'COMPANY', 'LTD', 'LIMITED', 'PLC', 'LLC', 'LP', 'NV', 'SA', 'AG', 'SE', 'AS', 'DEL', 'NEW', 'THE', 'ADR', 'COM', 'FORMERLY']);

/** A company's name in a form in which both lists write it alike. */
export function plainName(name: string): string {
  const words = name.toUpperCase().replace(/\s*\/[A-Z]{2,3}\/?\s*$/, '').replace(/['’.]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim()
    .replace(/ (S A|N V|L P)$/, (ending) => ` ${ending.replaceAll(' ', '')}`).split(' ');
  while (words.length > 1 && ENDINGS.has(words.at(-1)!)) words.pop();
  if (words[0] === 'THE') words.shift();
  return words.filter((word) => word !== 'AND').map((word) => WORDS[word] ?? word).join('');
}

/** The 13F cuts long names: "TAIWAN SEMICONDUCTOR MANUFAC". */
const CUT = 26;
const isSameCompany = (filed: string, plainFiled: string, plain: string) =>
  plainFiled === plain || (filed.length >= CUT && plainFiled.length >= 12 && plain.startsWith(plainFiled));

const total = (holdings: Holding[]) => holdings.reduce((sum, { value }) => sum + value, 0);
const together = (holdings: Holding[]): Amount | undefined => (holdings.length === 0 ? undefined
  : { shares: holdings.reduce((sum, { shares }) => sum + shares, 0), value: total(holdings) });

export interface Company { ticker: string; name: string; }

// Two classes of shares of a company are one position. The funds of one trust are not.
const isTrust = (name: string) => /\b(ISHARES|SPDR|ETF|TRUST|TR|FUND|FUNDS|FD|INVESCO|VANECK|PROSHARES|DIREXION)\b/i.test(name);

const LARGEST = 5;
const CHANGES = 6;
const BIG_CHANGE = 0.2;

/** What stands out in a report: the largest holdings, what changed most, and the companies of the watchlist. listed: every company with a ticker, the larger ones first. */
export function readFund(now: FundReport, before: FundReport | null, watched: Company[], listed: Company[] = watched):
{ count: number; total: number; largest: Position[]; changes: Position[]; watched: Position[] } {
  const old = before?.holdings ?? [];
  const optionsOn = new Set(now.options.map(plainName));
  const totals = { old: total(old), now: total(now.holdings) };
  const tickers = new Map<string, string>();
  for (const { ticker, name } of listed) if (!tickers.has(plainName(name))) tickers.set(plainName(name), ticker);
  const tickerOf = (filed: string): string | null => {
    const plain = plainName(filed);
    return tickers.get(plain) ?? [...tickers].find(([name]) => isSameCompany(filed, plain, name))?.[1] ?? null;
  };
  function position(ticker: string | null, was: Holding[], is: Holding[]): Position {
    const [previous, current] = [together(was), together(is)];
    const { value } = (current ?? previous)!;
    return {
      name: (is[0] ?? was[0]).name, ticker, ...compare(previous, current), value, weight: value / (current ? totals.now : totals.old),
      options: optionsOn.has(plainName((is[0] ?? was[0]).name)),
    };
  }

  const keyOf = ({ cusip, name }: Holding) => (isTrust(name) ? cusip : tickerOf(name) ?? cusip);
  const [byKeyOld, byKeyNow] = [old, now.holdings].map((holdings) => {
    const groups = new Map<string, Holding[]>();
    for (const holding of holdings) groups.set(keyOf(holding), [...(groups.get(keyOf(holding)) ?? []), holding]);
    return groups;
  });
  const all = [...new Set([...byKeyNow.keys(), ...byKeyOld.keys()])].map((key) => {
    const [was, is] = [byKeyOld.get(key) ?? [], byKeyNow.get(key) ?? []];
    const { name, cusip } = is[0] ?? was[0];
    return position(key === cusip || isTrust(name) ? null : key, was, is);
  });
  const byWeight = (a: Position, b: Position) => b.weight - a.weight;
  return {
    count: byKeyNow.size, total: totals.now,
    largest: all.filter(({ move }) => move !== 'sold').sort(byWeight).slice(0, LARGEST),
    // Without the quarter before, everything would look new.
    changes: before ? all.filter(({ move, change }) => move === 'new' || move === 'sold' || Math.abs(change ?? 0) >= BIG_CHANGE).sort(byWeight).slice(0, CHANGES) : [],
    watched: watched.flatMap(({ ticker, name }) => {
      const plain = plainName(name);
      const [was, is] = [old, now.holdings].map((holdings) => holdings.filter((holding) => isSameCompany(holding.name, plainName(holding.name), plain)));
      return was.length + is.length > 0 ? [position(ticker, was, is)] : [];
    }),
  };
}
