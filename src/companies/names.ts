import { TECH_COMPANIES } from '@/src/strength/techCompanies';
import { BIG_STOCKS } from '@/src/technical/bigStocks';
import { OTHER_NAMES } from './otherNames';

/** Companies in neither list whose official name does not shorten well. Edit freely. */
const MORE_NAMES: Record<string, string> = {
  GOOG: 'Alphabet', NBIS: 'Nebius', CRWV: 'CoreWeave', 'BRK-B': 'Berkshire Hathaway', 'BRK-A': 'Berkshire Hathaway',
  MCD: "McDonald's", LOW: "Lowe's", KO: 'Coca Cola', PG: 'Procter & Gamble', JNJ: 'Johnson & Johnson', HD: 'Home Depot',
  NVO: 'Novo Nordisk', SAP: 'SAP', BABA: 'Alibaba', PYPL: 'PayPal', SHOP: 'Shopify', IREN: 'IREN', SMCI: 'Supermicro',
};

const NAMES = new Map<string, string>([
  ...Object.entries(MORE_NAMES), ...[...TECH_COMPANIES, ...BIG_STOCKS].map(({ ticker, name }): [string, string] => [ticker, name]),
]);

// "Inc", "Corp" and the like at the end of a name, and the state that the SEC adds to some: "BANK OF AMERICA CORP /DE/".
const STATE = /\s*\/[A-Z]{2,3}\/?$/;
const LEGAL = /[\s,]+(&\s*co|inc|incorporated|corp|corporation|co|company|ltd|limited|plc|llc|l\.?p|n\.?\s?v|s\.?\s?a|a\/s|a s|ag|se)\.?$/i;
const SMALL = new Set(['of', 'the', 'and', 'for', 'de']);
// Words of up to three letters that are not initials.
const SHORT_WORDS = new Set(['new', 'old', 'big', 'sea', 'sun', 'red', 'sky', 'oil', 'gas', 'air', 'car', 'bay', 'one', 'two', 'all', 'pay', 'box', 'lam', 'eli', 'gen', 'key', 'pan', 'us']);

function capitalize(word: string, index: number): string {
  const lower = word.toLowerCase();
  if (index > 0 && SMALL.has(lower)) return lower;
  if (/[&\d]/.test(word) || (word.length <= 3 && !SHORT_WORDS.has(lower) && !SMALL.has(lower))) return word;
  return lower.replace(/(^|-)[a-z]/g, (start) => start.toUpperCase());
}

function shorten(official: string): string {
  let name = official.trim().replace(STATE, '');
  for (let shorter = name.replace(LEGAL, ''); shorter && shorter !== name; shorter = name.replace(LEGAL, '')) name = shorter;
  // The SEC writes many names in capitals, some of them only in part.
  return name.split(/\s+/).map((word, i) => (word === word.toUpperCase() ? capitalize(word, i) : word)).join(' ');
}

/** The one short name of a company on every screen. official: its name in the SEC's list, or the ticker without one. */
export function companyName(ticker: string, official: string): string {
  const symbol = ticker.toUpperCase();
  return NAMES.get(symbol) ?? (official.toUpperCase() === symbol ? official : shorten(official));
}

// Marks and doubled letters differ from one Hebrew spelling to another: ג'יי and ג׳יי, ויזה and וויזה.
const normalize = (text: string) => text.toLowerCase().replace(/["'׳״’.]/g, '').replace(/[-–]/g, ' ').replace(/ו+/g, 'ו').replace(/י+/g, 'י').trim();

const SEARCHED = [...new Set([...NAMES.keys(), ...Object.keys(OTHER_NAMES)])]
  .map((ticker) => ({ ticker, names: [NAMES.get(ticker) ?? '', ...(OTHER_NAMES[ticker] ?? [])].map((name) => ` ${normalize(name)}`) }));

/** The tickers of well-known companies by the names people use, in Hebrew too: a match starts at the start of a word. */
export function tickersNamed(query: string): string[] {
  const wanted = normalize(query);
  return wanted ? SEARCHED.filter(({ names }) => names.some((name) => name.includes(` ${wanted}`))).map(({ ticker }) => ticker) : [];
}
