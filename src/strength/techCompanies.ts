/**
 * The large technology and AI companies that the Fundamentals screen checks. Edit freely: the ticker as the SEC writes
 * it, and the name to show. Each company is two or three requests to the SEC every few days. A company that reports to
 * the SEC only once a year, such as TSM, also takes 3 of the 25 daily requests to Alpha Vantage once a week, so add few of those.
 */
export const TECH_COMPANIES: { ticker: string; name: string }[] = [
  { ticker: 'NVDA', name: 'NVIDIA' },
  { ticker: 'MSFT', name: 'Microsoft' },
  { ticker: 'AAPL', name: 'Apple' },
  { ticker: 'GOOGL', name: 'Alphabet' },
  { ticker: 'AMZN', name: 'Amazon' },
  { ticker: 'META', name: 'Meta' },
  { ticker: 'AVGO', name: 'Broadcom' },
  { ticker: 'TSM', name: 'TSMC' },
  { ticker: 'ORCL', name: 'Oracle' },
  { ticker: 'PLTR', name: 'Palantir' },
  { ticker: 'AMD', name: 'Advanced Micro Devices' },
  { ticker: 'MU', name: 'Micron' },
  { ticker: 'INTC', name: 'Intel' },
  { ticker: 'QCOM', name: 'Qualcomm' },
  { ticker: 'MRVL', name: 'Marvell' },
  { ticker: 'AMAT', name: 'Applied Materials' },
  { ticker: 'LRCX', name: 'Lam Research' },
  { ticker: 'KLAC', name: 'KLA' },
  { ticker: 'ANET', name: 'Arista Networks' },
  { ticker: 'VRT', name: 'Vertiv' },
  { ticker: 'DELL', name: 'Dell' },
  { ticker: 'IBM', name: 'International Business Machines' },
  { ticker: 'CRM', name: 'Salesforce' },
  { ticker: 'NOW', name: 'ServiceNow' },
  { ticker: 'ADBE', name: 'Adobe' },
  { ticker: 'SNOW', name: 'Snowflake' },
  { ticker: 'APP', name: 'AppLovin' },
  { ticker: 'CRWD', name: 'CrowdStrike' },
  { ticker: 'PANW', name: 'Palo Alto Networks' },
  { ticker: 'CDNS', name: 'Cadence' },
];
