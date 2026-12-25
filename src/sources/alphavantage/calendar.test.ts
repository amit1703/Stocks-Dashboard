import { QuotaExceededError } from './index';
import { fetchReportCalendar } from './calendar';

const CSV = [
  'symbol,name,reportDate,fiscalDateEnding,estimate,currency,timeOfTheDay',
  'AMD,ADVANCED MICRO DEVICES INCORPORATED,2027-02-02,2026-12-31,2.59,USD,',
  'FLG,"FLAGSTAR BANK, N.A.",2027-01-29,2026-12-31,0.03,USD,pre-market',
  'MOG.A,MOOG INCORPORATED,2027-01-29,2026-12-31,2.88,USD,',
].join('\r\n');

test('reads the next report of every company, with the tickers as the SEC writes them', async () => {
  const fetchText = vi.fn(async () => CSV);
  expect(await fetchReportCalendar('KEY', fetchText)).toEqual({ AMD: '2027-02-02', FLG: '2027-01-29', 'MOG-A': '2027-01-29' });
  expect(fetchText).toHaveBeenCalledExactlyOnceWith('https://www.alphavantage.co/query?function=EARNINGS_CALENDAR&horizon=3month&apikey=KEY');
});

test('of two dates of one company the first counts', async () => {
  expect(await fetchReportCalendar('KEY', async () => `${CSV}\nAMD,AMD,2027-01-05,2026-12-31,,USD,`)).toMatchObject({ AMD: '2027-01-05' });
});

test('a message instead of the list is a used-up quota, and does not quote the key', async () => {
  const answer = fetchReportCalendar('KEY', async () => '{"Information": "KEY has reached 25 requests"}');
  await expect(answer).rejects.toBeInstanceOf(QuotaExceededError);
  await expect(answer).rejects.toThrow('<key> has reached');
});

test('a list without companies is an error', async () => {
  await expect(fetchReportCalendar('KEY', async () => CSV.split('\r\n')[0])).rejects.toThrow('no companies');
});
