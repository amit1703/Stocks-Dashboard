/**
 * The large stocks that the Technical screen looks through for interesting charts. Edit freely: the ticker as Yahoo
 * writes it (BRK-B, not BRK.B), and the name to show. Each stock is one request to Yahoo Finance whenever its stored
 * prices are too old, so keep the list to a few dozen.
 */
export const BIG_STOCKS: { ticker: string; name: string }[] = [
  { ticker: 'NVDA', name: 'NVIDIA' },
  { ticker: 'AMD', name: 'Advanced Micro Devices' },
  { ticker: 'AAPL', name: 'Apple' },
  { ticker: 'MSFT', name: 'Microsoft' },
  { ticker: 'GOOGL', name: 'Alphabet' },
  { ticker: 'AMZN', name: 'Amazon' },
  { ticker: 'META', name: 'Meta' },
  { ticker: 'TSLA', name: 'Tesla' },
  { ticker: 'AVGO', name: 'Broadcom' },
  { ticker: 'TSM', name: 'TSMC' },
  { ticker: 'ASML', name: 'ASML Holding' },
  { ticker: 'MU', name: 'Micron' },
  { ticker: 'INTC', name: 'Intel' },
  { ticker: 'QCOM', name: 'Qualcomm' },
  { ticker: 'ARM', name: 'Arm' },
  { ticker: 'PLTR', name: 'Palantir' },
  { ticker: 'ORCL', name: 'Oracle' },
  { ticker: 'CRM', name: 'Salesforce' },
  { ticker: 'SNOW', name: 'Snowflake' },
  { ticker: 'NFLX', name: 'Netflix' },
  { ticker: 'UBER', name: 'Uber' },
  { ticker: 'COIN', name: 'Coinbase' },
  { ticker: 'JPM', name: 'JPMorgan Chase' },
  { ticker: 'V', name: 'Visa' },
  { ticker: 'LLY', name: 'Eli Lilly' },
  { ticker: 'UNH', name: 'UnitedHealth' },
  { ticker: 'WMT', name: 'Walmart' },
  { ticker: 'COST', name: 'Costco' },
  { ticker: 'XOM', name: 'ExxonMobil' },
  { ticker: 'BA', name: 'Boeing' },
];
