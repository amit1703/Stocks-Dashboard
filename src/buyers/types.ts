/** What someone has to do with the company, in plain groups. A holder owns over 10% and is neither an officer nor a director. */
export type Role = 'ceo' | 'cfo' | 'officer' | 'director' | 'holder';

/** One line of a Form 4: only what was bought or sold on the market counts as a trade. */
export interface Trade { side: 'buy' | 'sell'; date: string; shares: number; dollars: number | null; }

/** A Form 4 as it is kept. */
export interface InsiderFiling {
  issuerCik: string;
  owner: { cik: string; name: string; role: Role };
  planned: boolean;        // sold or bought by a plan set in advance, Rule 10b5-1
  trades: Trade[];
  /** What the owner holds after the filing, over all accounts, options and classes of shares that it lists. */
  after: number | null;
}

/** What one person did on one side over the whole window, planned and unplanned apart. */
export interface PersonTrades {
  name: string; role: Role; side: Trade['side']; planned: boolean;
  days: number; from: string; to: string;
  shares: number; dollars: number | null;
  /** Of a sale: the part of the holding that was sold. */
  part: number | null;
  url: string;             // the latest of the filings
}

export type Verdict =
  | 'severalBought' | 'oneBought' | 'largeSale'                              // stand out
  | 'planned' | 'smallSales' | 'mixedSales' | 'smallBuys' | 'holder' | 'pay' // routine
  | 'quiet' | 'none';

export interface InsiderStock {
  ticker: string; name: string;
  verdict: Verdict;
  /** How many officers or directors the verdict is about, and for how much. */
  people: number; dollars: number | null;
  part: number | null;     // of the holding, when the verdict is about the sale of one person
  planned: boolean;        // whether all that the verdict is about was planned in advance
  sellers: number;         // officers and directors who sold in the window, whatever the verdict is about
  trades: PersonTrades[];  // those that the verdict is about first
  reports: number;         // filings in the window
  read: number;            // of them, those that were read: the latest, up to a limit
}

export type Move = 'new' | 'added' | 'reduced' | 'sold' | 'same';

export interface Holding { cusip: string; name: string; title: string; shares: number; value: number; }

/** One 13F as it is kept: its shares, one row for each security, and the names of the companies that it has options on. */
export interface FundReport { quarter: string; filed: string; url: string; holdings: Holding[]; options: string[]; }

export interface Position {
  name: string; ticker: string | null;
  move: Move;
  change: number | null;   // of the number of shares, where there were some before and after
  value: number;           // at the end of the quarter, or of the one before when all was sold
  weight: number;          // part of the reported shares, by the same quarter
  options: boolean;        // whether the fund also reports options on the company now
}

export interface FundPage {
  id: string;
  quarter: string; filed: string; url: string;
  before: string | null;   // the quarter it is compared with
  count: number; total: number;
  largest: Position[]; changes: Position[];
  watched: Position[];     // each with its ticker
  /** Set when the fund says that another company reports for it since then. */
  reportsElsewhereSince?: string;
}
