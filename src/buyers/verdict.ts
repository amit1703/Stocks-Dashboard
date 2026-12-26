import type { InsiderFiling, PersonTrades, Verdict } from './types';

export const WINDOW_DAYS = 183;          // about six months
export const TOGETHER_DAYS = 30;         // purchases of several people this close to each other count together
export const SMALL_PURCHASE = 10_000;    // dollars; a smaller purchase of one person does not stand out
export const LARGE_PART = 0.2;           // of what the person held
export const LARGE_SALE = 100_000;       // dollars; a part of a tiny holding does not stand out
export const HUGE_SALE = 100_000_000;    // dollars; this much stands out whatever part it is

export type FiledTrades = InsiderFiling & { url: string; filed: string };

const DAY = 24 * 60 * 60 * 1000;
const sum = (values: (number | null)[]): number | null => (values.some((value) => value === null) ? null : values.reduce<number>((total, value) => total + value!, 0));

/** One line for each person, side and kind. Filings are taken from the oldest to the latest. */
export function byPerson(filings: FiledTrades[]): PersonTrades[] {
  const groups = new Map<string, { filings: FiledTrades[]; side: PersonTrades['side'] }>();
  for (const filing of [...filings].sort((a, b) => `${a.filed} ${a.url}`.localeCompare(`${b.filed} ${b.url}`))) {
    for (const side of new Set(filing.trades.map((trade) => trade.side))) {
      const key = `${filing.owner.cik}|${side}|${filing.planned}`;
      groups.set(key, { side, filings: [...(groups.get(key)?.filings ?? []), filing] });
    }
  }
  return [...groups.values()].map(({ filings: own, side }) => {
    const latest = own.at(-1)!;
    const trades = own.flatMap((filing) => filing.trades.filter((trade) => trade.side === side));
    const dates = trades.map(({ date }) => date).sort();
    const shares = trades.reduce((total, trade) => total + trade.shares, 0);
    return {
      name: latest.owner.name, role: latest.owner.role, side, planned: latest.planned,
      days: new Set(dates).size, from: dates[0], to: dates.at(-1)!,
      shares, dollars: sum(trades.map(({ dollars }) => dollars)),
      part: side === 'sell' && latest.after !== null ? shares / (shares + latest.after) : null,
      url: latest.url,
    };
  });
}

/** Whether two different people bought within the days that count as together. */
function boughtTogether(filings: FiledTrades[], buyers: Set<string>): boolean {
  const buys = filings.filter(({ owner }) => buyers.has(owner.cik))
    .flatMap(({ owner, trades }) => trades.filter(({ side }) => side === 'buy').map(({ date }) => ({ cik: owner.cik, time: Date.parse(date) })));
  return buys.some((one) => buys.some((other) => one.cik !== other.cik && Math.abs(one.time - other.time) <= TOGETHER_DAYS * DAY));
}

const byDollars = (a: PersonTrades, b: PersonTrades) => (b.dollars ?? 0) - (a.dollars ?? 0);
const isLargeSale = ({ side, planned, role, part, dollars }: PersonTrades) =>
  side === 'sell' && !planned && role !== 'holder' && dollars !== null
  && (dollars >= HUGE_SALE || (part !== null && part >= LARGE_PART && dollars >= LARGE_SALE));

/** What the reports of one company add up to. everFiled: whether the SEC has such reports about it at all. */
export function judge(filings: FiledTrades[], everFiled: boolean): { verdict: Verdict; people: number; dollars: number | null; part: number | null; planned: boolean; trades: PersonTrades[]; sellers: number } {
  const all = byPerson(filings);
  const sorted = (first: PersonTrades[]) => [...first.sort(byDollars), ...all.filter((line) => !first.includes(line)).sort(byDollars)];
  const answer = (verdict: Verdict, about: PersonTrades[]) => ({
    verdict, people: new Set(about.map(({ name }) => name)).size, dollars: sum(about.map(({ dollars }) => dollars)), part: about.length === 1 ? about[0].part : null,
    planned: about.length > 0 && about.every(({ planned }) => planned), trades: sorted(about),
    sellers: new Set(all.filter(({ side, role }) => side === 'sell' && role !== 'holder').map(({ name }) => name)).size,
  });

  const buys = all.filter(({ side, role }) => side === 'buy' && role !== 'holder');
  // Without a price nobody can say how much it was, so it does not stand out.
  const real = buys.filter(({ dollars }) => dollars !== null && dollars >= SMALL_PURCHASE);
  if (real.length > 0) {
    const names = new Set(real.map(({ name }) => name));
    const buyers = new Set(filings.filter(({ owner }) => names.has(owner.name)).map(({ owner }) => owner.cik));
    return answer(boughtTogether(filings, buyers) ? 'severalBought' : 'oneBought', real);
  }
  const large = all.filter(isLargeSale);
  if (large.length > 0) return answer('largeSale', large);

  const sales = all.filter(({ side, role }) => side === 'sell' && role !== 'holder');
  if (sales.length > 0) {
    return answer(sales.every(({ planned }) => planned) ? 'planned' : sales.some(({ planned }) => planned) ? 'mixedSales' : 'smallSales', sales);
  }
  if (buys.length > 0) return answer('smallBuys', buys);
  if (all.length > 0) return answer('holder', all);
  return answer(filings.length > 0 ? 'pay' : everFiled ? 'quiet' : 'none', []);
}

export const standsOut = (verdict: Verdict): boolean => ['severalBought', 'oneBought', 'largeSale'].includes(verdict);
