import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import sample from '@/fixtures/buyers.json';
import { FUNDS } from '@/src/buyers/funds';
import type { InsiderStock } from '@/src/buyers/types';
import { stripIsolates } from '@/src/i18n/bidi';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { BuyersPanel } from './BuyersPanel';

const companies = [{ ticker: 'NVDA', name: 'NVIDIA' }, { ticker: 'NBIS', name: 'Nebius' }];
const quiet: InsiderStock = { ...(sample.insiders[1] as InsiderStock), verdict: 'planned', people: 2, dollars: 1_200_000 };
/** Answers from the sample data, except for the addresses that are given. */
const serve = (over: Record<string, () => Response> = {}) => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
  const [part, id] = url.split('/').slice(-2);
  const own = over[id];
  if (own) return own();
  return Response.json(part === 'insiders' ? sample.insiders.find(({ ticker }) => ticker === id) : sample.funds.find((fund) => fund.id === id));
}));
afterEach(() => vi.unstubAllGlobals());

test('what stands out comes first with what it may mean, and the routine is folded', async () => {
  serve({ NBIS: () => Response.json(quiet) });
  render(<BuyersPanel companies={companies} />);
  const first = within(await screen.findByRole('region', { name: 'Stands out' }));
  expect(await first.findByText('One manager or director sold 13% of the holding, for $946.6M. It was not marked as planned in advance.')).toBeInTheDocument();
  expect(first.getByText(/not a verdict on the company/)).toBeInTheDocument();
  expect(first.getAllByRole('link', { name: 'The report at the SEC' })[0]).toHaveAttribute('href', expect.stringContaining('https://www.sec.gov/Archives/edgar/data/1045810/'));
  const rest = within(await screen.findByRole('region', { name: 'Routine or quiet' }));
  const trade = rest.getByText('Ophir Nave');
  expect(trade).not.toBeVisible();
  await userEvent.click(rest.getByText('2 people sold for $1.2M, all of it planned in advance.'));
  expect(trade).toBeVisible();
});

test('when nothing stands out, that is said', async () => {
  serve({ NVDA: () => Response.json({ ...quiet, ticker: 'NVDA', name: 'NVIDIA' }), NBIS: () => Response.json(quiet) });
  render(<BuyersPanel companies={companies} />);
  expect(await screen.findByText(/Nothing stands out/)).toBeInTheDocument();
});

test('a company that fails is named, and can be asked for again', async () => {
  let fails = true;
  serve({ NBIS: () => (fails ? Response.json({ error: 'upstream_unavailable' }, { status: 503 }) : Response.json(quiet)) });
  render(<BuyersPanel companies={companies} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('The reports of NBIS could not be loaded.');
  fails = false;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(await screen.findByText(/2 people sold/)).toBeInTheDocument();
});

test('says when the contact for the SEC is missing, and when the watchlist is empty', async () => {
  serve({ NVDA: () => Response.json({ error: 'sec_contact_missing' }, { status: 503 }), NBIS: () => Response.json({ error: 'sec_contact_missing' }, { status: 503 }) });
  const { unmount } = render(<BuyersPanel companies={companies} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('SEC_CONTACT');
  unmount();
  render(<BuyersPanel companies={[]} />);
  expect(screen.getByRole('link', { name: 'To the watchlist' })).toHaveAttribute('href', '/watchlist');
});

test('the funds: the watchlist first, with counts, and then each fund', async () => {
  serve();
  render(<BuyersPanel companies={[...companies, { ticker: 'SOFI', name: 'SoFi' }]} />);
  await userEvent.click(screen.getByRole('button', { name: 'Big funds' }));
  const watched = within(await screen.findByRole('region', { name: 'In your watchlist' }));
  expect(watched.getByText('4 bought.')).toBeInTheDocument();
  expect(watched.getByText('It weighs most in Altimeter: 23% of its shares.')).toBeInTheDocument();
  // Only one fund had Nebius, so what it did stands in the row, with the options that a mere "sold" would hide.
  expect(watched.getByText('sold all').closest('li')).toHaveTextContent('Situational Awareness: sold all · was 6.1% of the fund · also has options on it');
  expect(watched.getByText('None of the funds reported shares of SOFI.')).toBeInTheDocument();
  expect(screen.getByText(/held on Sep 30, 2026, against the quarter before. The reports came until Nov 16, 2026/)).toBeInTheDocument();
  const each = within(screen.getByRole('region', { name: 'Each fund' }));
  expect(each.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(FUNDS.map(({ name }) => name));
  expect(each.getByRole('link', { name: 'Apple' })).toHaveAttribute('href', '/stock/AAPL');
});

test('in Hebrew only names and figures stay in Latin letters', async () => {
  serve({ NBIS: () => Response.json(quiet) });
  const { container } = render(<LanguageProvider lang="he"><BuyersPanel companies={companies} /></LanguageProvider>);
  await screen.findByText(/והכול/);
  const names = [...sample.insiders.flatMap(({ ticker, name, trades }) => [ticker, name, ...trades.map((trade) => trade.name)]),
    ...sample.funds.flatMap(({ largest, changes }) => [...largest, ...changes].map(({ name }) => name)), ...FUNDS.map(({ name }) => name), 'SEC', 'AI'].sort((a, b) => b.length - a.length);
  const left = () => names.reduce((text, name) => text.replaceAll(name, ''), stripIsolates(container.textContent!)).replace(/\d[BMK]/g, '').match(/[A-Za-z]+/g);
  expect(left()).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'קרנות גדולות' }));
  await screen.findByRole('region', { name: 'כל קרן בנפרד' });
  expect(left()).toBeNull();
});
