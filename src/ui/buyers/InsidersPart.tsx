import Link from 'next/link';
import { useState, type JSX } from 'react';
import type { Company } from '@/src/buyers/form13f';
import type { InsiderStock, PersonTrades } from '@/src/buyers/types';
import { standsOut } from '@/src/buyers/verdict';
import { formatValue } from '@/src/contract/format';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { LoadingRows } from '@/src/ui/shell/LoadingRows';
import { stockPath } from '@/src/ui/shell/paths';
import { HowToRead, percent, Problem, Section, StockName } from './parts';
import { isFailed, useEach } from './useEach';

const SHOWN = 3;
const urlOf = (ticker: string) => `/api/buyers/insiders/${encodeURIComponent(ticker)}`;
const money = (dollars: number | null) => (dollars === null ? null : formatValue(dollars, 'currency', 'USD'));

function TradeLine({ trade }: { trade: PersonTrades }): JSX.Element {
  const lang = useLang();
  const t = useMessages().buyers;
  const { name, role, side, planned, days, from, to, shares, dollars, part, url } = trade;
  const did = side === 'buy' ? t.insiders.bought : t.insiders.sold;
  const more = [
    ...(part !== null ? [t.insiders.part(percent(part))] : []),
    t.insiders.days(days, formatDay(from, lang), formatDay(to, lang)),
    ...(planned ? [t.insiders.planned] : []),
  ];
  return (
    <li className="py-1.5">
      <p>
        <bdi className="font-medium">{name}</bdi>, {t.insiders.roles[role]}:{' '}
        <span className={`font-semibold ${side === 'buy' ? 'text-pos' : planned ? 'text-soft' : 'text-neg'}`}>{did(money(dollars), formatValue(shares, 'shares'))}</span>
      </p>
      <p className="text-sm text-muted">
        {more.join(' · ')} · <a href={url} target="_blank" rel="noopener noreferrer" className="underline decoration-rule underline-offset-4 hover:text-text">{t.source}</a>
      </p>
    </li>
  );
}

function Trades({ stock }: { stock: InsiderStock }): JSX.Element | null {
  const messages = useMessages();
  const t = messages.buyers;
  const [all, setAll] = useState(false);
  const { trades, read, reports } = stock;
  return (
    <>
      {trades.length > 0 && (
        <ul className="mt-3">
          {(all ? trades : trades.slice(0, SHOWN)).map((trade) => <TradeLine key={`${trade.url}${trade.side}${trade.planned}`} trade={trade} />)}
        </ul>
      )}
      {trades.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="cursor-pointer py-2 text-sm text-muted hover:text-text">
          {all ? messages.showFewer : messages.showMore(trades.length - SHOWN)}
        </button>
      )}
      {read < reports && <p className="mt-1 text-[13px] text-faint">{t.insiders.onlyLatest(read, reports)}</p>}
    </>
  );
}

const ROW = 'grid gap-x-10 gap-y-2 md:grid-cols-[11rem_minmax(0,1fr)]';

function Fact({ stock }: { stock: InsiderStock }): JSX.Element {
  const t = useMessages().buyers.insiders;
  return <>{t.facts[stock.verdict]({ people: stock.people, dollars: money(stock.dollars), part: stock.part === null ? null : percent(stock.part), planned: stock.planned })}</>;
}

/** What the managers and directors of the companies in the watchlist did: first what stands out and what it may mean, then the rest, folded. */
export function InsidersPart({ companies }: { companies: Company[] }): JSX.Element {
  const messages = useMessages();
  const t = messages.buyers;
  const { answers, done, retry } = useEach<InsiderStock>(companies.map(({ ticker }) => ticker), urlOf);
  if (companies.length === 0) {
    return <p className="mt-8 text-lg">{t.noWatchlist} <Link href="/watchlist" className="text-muted underline underline-offset-4 hover:text-text">{t.toWatchlist}</Link></p>;
  }

  const stocks = companies.flatMap(({ ticker }) => { const answer = answers[ticker]; return answer && !isFailed(answer) ? [answer] : []; });
  const failures = companies.flatMap(({ ticker }) => { const answer = answers[ticker]; return isFailed(answer) ? [{ ticker, ...answer }] : []; });
  const loading = done < companies.length;
  const first = stocks.filter(({ verdict }) => standsOut(verdict));
  const rest = stocks.filter(({ verdict }) => !standsOut(verdict));

  return (
    <>
      <p className="mt-6 max-w-[62ch] text-muted">{t.insiders.about}</p>
      {loading && <p role="status" className="mt-3 text-sm text-muted">{t.insiders.loading(done, companies.length)}</p>}
      {failures.length > 0 && !loading && <Problem text={t.insiders.failedFor(failures.map(({ ticker }) => ticker).join(', '))} failures={failures} retry={retry} />}

      {(first.length > 0 || loading || stocks.length > 0) && (
        <Section id="buyers-first" title={t.insiders.standsOut}>
          {first.length > 0 && (
            <ul className="mt-3 border-b border-line">
              {first.map((stock) => (
                <li key={stock.ticker} className={`border-t border-line py-6 ${ROW}`}>
                  <Link href={stockPath(stock.ticker)} aria-label={t.toStock(stock.ticker)} className="self-start hover:text-soft"><StockName {...stock} /></Link>
                  <div className="max-w-[68ch]">
                    <p className="text-[19px] leading-snug font-medium"><Fact stock={stock} /></p>
                    <p className="mt-1.5 leading-relaxed text-soft">
                      {t.insiders.meaning[stock.verdict]}
                      {stock.verdict !== 'largeSale' && stock.sellers > 0 && ` ${t.insiders.alsoSold(stock.sellers)}`}
                    </p>
                    <Trades stock={stock} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {first.length === 0 && !loading && <p className="mt-3 text-lg">{t.insiders.nothing}</p>}
          {loading && <LoadingRows rows={first.length > 0 ? 1 : 3} className="mt-3" />}
        </Section>
      )}

      {rest.length > 0 && (
        <Section id="buyers-rest" title={t.insiders.routine} note={t.insiders.routineNote}>
          <ul className="mt-3 border-b border-line">
            {rest.map((stock) => (
              <li key={stock.ticker} className="border-t border-line">
                {stock.trades.length > 0 ? (
                  <details>
                    <summary className={`cursor-pointer list-none items-baseline py-4 hover:text-soft [&::-webkit-details-marker]:hidden ${ROW}`}>
                      <StockName {...stock} /><span className="text-muted"><Fact stock={stock} /></span>
                    </summary>
                    <div className="max-w-[68ch] pb-6 md:ms-[13.5rem]">
                      <Trades stock={stock} />
                      <Link href={stockPath(stock.ticker)} className="mt-2 inline-block text-sm text-muted underline underline-offset-4 hover:text-text">{t.toStock(stock.ticker)}</Link>
                    </div>
                  </details>
                ) : (
                  <div className={`items-baseline py-4 ${ROW}`}><StockName {...stock} /><span className="text-muted"><Fact stock={stock} /></span></div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <HowToRead about="insiders" />
    </>
  );
}
