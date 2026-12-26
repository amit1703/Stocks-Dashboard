import Link from 'next/link';
import type { JSX } from 'react';
import type { Company } from '@/src/buyers/form13f';
import { FUNDS } from '@/src/buyers/funds';
import type { FundPage, Move, Position } from '@/src/buyers/types';
import { formatValue } from '@/src/contract/format';
import { isolateLatin } from '@/src/i18n/bidi';
import { formatDate } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { LoadingRows } from '@/src/ui/shell/LoadingRows';
import { stockPath } from '@/src/ui/shell/paths';
import { LABEL } from '@/src/ui/shell/type';
import { HowToRead, percent, Problem, Section, StockName } from './parts';
import { isFailed, useEach } from './useEach';

const IDS = FUNDS.map(({ id }) => id);
const urlOf = (id: string) => `/api/buyers/funds/${id}`;
const COLOR: Record<Move, string> = { new: 'text-pos', added: 'text-pos', reduced: 'text-neg', sold: 'text-neg', same: 'text-muted' };

/** What was done, how much of the fund it is, and whether there are options too. */
function Did({ position: { move, change, weight, options } }: { position: Position }): JSX.Element {
  const t = useMessages().buyers.funds;
  return (
    <>
      <span className={`font-semibold ${COLOR[move]}`}>{t.move(move, change)}</span>
      <span className="text-sm text-muted"> · {(move === 'sold' ? t.weightBefore : t.weight)(percent(weight))}{options && ` · ${t.options}`}</span>
    </>
  );
}

const ROW = 'grid items-baseline gap-x-10 gap-y-2 md:grid-cols-[11rem_minmax(0,1fr)]';
const nameOf = (id: string) => FUNDS.find((fund) => fund.id === id)!.name;

/** One company of the watchlist: how many funds bought and sold, and folded, what each one did. */
function Watched({ company, held, open }: { company: Company; held: { id: string; position: Position }[]; open: boolean }): JSX.Element {
  const messages = useMessages().buyers;
  const t = messages.funds;
  const count = (...moves: Move[]) => held.filter(({ position }) => moves.includes(position.move)).length;
  const [heaviest] = held.filter(({ position }) => position.move !== 'sold');
  // One fund needs no count, and has nothing more to open.
  if (held.length === 1) {
    return (
      <li className={`border-t border-line py-4 ${ROW}`}>
        <StockName {...company} />
        <span><bdi className="font-medium">{nameOf(held[0].id)}</bdi>: <Did position={held[0].position} /></span>
      </li>
    );
  }
  return (
    <li className="border-t border-line">
      <details open={open}>
        <summary className={`cursor-pointer list-none py-4 hover:text-soft [&::-webkit-details-marker]:hidden ${ROW}`}>
          <StockName {...company} />
          <span>
            <span className="font-medium">{t.tally(count('new', 'added'), count('sold', 'reduced'), count('same'))}</span>{' '}
            {heaviest && <span className="text-muted">{t.heaviest(nameOf(heaviest.id), percent(heaviest.position.weight))}</span>}
          </span>
        </summary>
        <div className="pb-6 md:ms-[13.5rem]">
          <ul className="grid gap-x-10 gap-y-2 lg:grid-cols-2">
            {held.map(({ id, position }) => <li key={id}><bdi className="font-medium">{nameOf(id)}</bdi>: <Did position={position} /></li>)}
          </ul>
          <Link href={stockPath(company.ticker)} className="mt-3 inline-block text-sm text-muted underline underline-offset-4 hover:text-text">{messages.toStock(company.ticker)}</Link>
        </div>
      </details>
    </li>
  );
}

function Positions({ title, positions, empty }: { title: string; positions: Position[]; empty?: string }): JSX.Element {
  return (
    <div>
      <h4 className={LABEL}>{title}</h4>
      {positions.length === 0 && <p className="mt-2 text-muted">{empty}</p>}
      <ul className="mt-2 space-y-2">
        {positions.map((position) => (
          <li key={position.name}>
            {position.ticker ? <Link href={stockPath(position.ticker)} className="font-medium hover:underline"><Ltr>{position.name}</Ltr></Link> : <Ltr className="font-medium">{position.name}</Ltr>}
            {': '}<Did position={position} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function FundRow({ fund, page, open }: { fund: typeof FUNDS[number]; page: FundPage; open: boolean }): JSX.Element {
  const lang = useLang();
  const messages = useMessages().buyers;
  const t = messages.funds;
  return (
    <li className="border-t border-line">
      <details open={open}>
        <summary className="cursor-pointer py-4 text-[19px] hover:text-soft">
          <h3 className="inline font-medium"><bdi>{fund.name}</bdi></h3>
          <span className="ms-3 text-sm text-muted">{t.size(page.count, formatValue(page.total, 'currency', 'USD'))}</span>
        </summary>
        <div className="pb-8">
          <p className="max-w-[62ch]">{lang === 'he' ? isolateLatin(fund.who.he!) : fund.who.en}</p>
          <p className="mt-1 text-sm text-muted">
            {t.onDay(formatDate(page.quarter, lang), formatDate(page.filed, lang))}{page.reportsElsewhereSince && ` ${t.elsewhere(formatDate(page.reportsElsewhereSince, lang))}`}{' '}
            <a href={page.url} target="_blank" rel="noopener noreferrer" className="underline decoration-rule underline-offset-4 hover:text-text">{messages.source}</a>
          </p>
          <div className="mt-6 grid gap-x-16 gap-y-8 md:grid-cols-2">
            <Positions title={t.largest} positions={page.largest} />
            <Positions title={t.changes} positions={page.changes} empty={page.before ? t.noChanges : t.noBefore} />
          </div>
        </div>
      </details>
    </li>
  );
}

/** What well-known funds held at the end of the last quarter: first in the companies of the watchlist, then each fund. */
export function FundsPart({ companies }: { companies: Company[] }): JSX.Element {
  const lang = useLang();
  const t = useMessages().buyers.funds;
  const { answers, done, retry } = useEach<FundPage>(IDS, urlOf);
  const pages = FUNDS.flatMap((fund) => { const page = answers[fund.id]; return page && !isFailed(page) ? [{ fund, page }] : []; });
  const failures = FUNDS.flatMap(({ id, name }) => { const answer = answers[id]; return isFailed(answer) ? [{ name, ...answer }] : []; });
  const loading = done < IDS.length;

  const watched = companies.map((company) => ({
    company,
    held: pages.flatMap(({ fund: { id }, page }) => { const position = page.watched.find(({ ticker }) => ticker === company.ticker); return position ? [{ id, position }] : []; })
      .sort((a, b) => Number(a.position.move === 'sold') - Number(b.position.move === 'sold') || b.position.weight - a.position.weight),
  }));
  const held = watched.filter((one) => one.held.length > 0).sort((a, b) => b.held.length - a.held.length);
  const missing = watched.filter((one) => one.held.length === 0).map(({ company }) => company.ticker);
  const latest = (pick: (page: FundPage) => string) => formatDate(pages.map(({ page }) => pick(page)).sort().at(-1)!, lang);

  return (
    <>
      {pages.length > 0 && <p className="mt-6 max-w-[62ch] text-muted">{t.about(latest(({ quarter }) => quarter), latest(({ filed }) => filed))}</p>}
      {loading && <p role="status" className="mt-3 text-sm text-muted">{t.loading(done, IDS.length)}</p>}
      {failures.length > 0 && !loading && <Problem text={t.failedFor(failures.map(({ name }) => name).join(', '))} failures={failures} retry={retry} />}

      {/* The counts are of all the funds, so they wait for the last one. */}
      {loading && <LoadingRows rows={4} className="mt-8" />}
      {!loading && pages.length > 0 && companies.length > 0 && (
        <Section id="buyers-watched" title={t.watched} note={held.length > 0 ? t.watchedNote : undefined}>
          {held.length > 0 ? (
            <ul className="mt-3 border-b border-line">{held.map((one, i) => <Watched key={one.company.ticker} {...one} open={i === 0} />)}</ul>
          ) : <p className="mt-3 text-lg">{t.noneHeld}</p>}
          {held.length > 0 && missing.length > 0 && <p className="mt-3 text-sm text-muted">{t.notHeld(missing.join(', '))}</p>}
        </Section>
      )}
      {!loading && pages.length > 0 && (
        <Section id="buyers-each" title={t.each}>
          <ul className="mt-3 border-b border-line">{pages.map(({ fund, page }, i) => <FundRow key={fund.id} fund={fund} page={page} open={i === 0} />)}</ul>
        </Section>
      )}
      <HowToRead about="funds" />
    </>
  );
}
