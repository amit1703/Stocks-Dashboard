import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { CARD_IDS } from '@/src/contract/ids';
import { cardTitle } from '@/src/i18n/labels';
import { getLang } from '@/src/i18n/server';
import { CompanyNotFoundError, getCompanyPage } from '@/src/server/company';
import { UpstreamUnavailableError } from '@/src/server/live';
import { stockPath, viewFromQuery } from '@/src/ui/shell/paths';
import { RememberStock } from '@/src/ui/shell/RememberStock';
import { ChartPage } from '@/src/ui/stock/ChartPage';
import { cardsInOrder } from '@/src/ui/stock/groups';
import { SetupNeeded } from '../SetupNeeded';
import { tickerFromParam } from '../tickerFromParam';

export const dynamic = 'force-dynamic';

interface Props { params: Promise<{ ticker: string; card: string }>; searchParams?: Promise<{ view?: string; range?: string }>; }

const cardFromParam = (card: string) => CARD_IDS.find((id) => id === card);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ticker, card } = await params;
  const id = cardFromParam(card);
  const name = tickerFromParam(ticker);
  return { title: id ? `${cardTitle(id, await getLang())} · ${name}` : name };
}

/** Null when the page needs a setting that is missing. */
async function load(ticker: string) {
  try {
    return await getCompanyPage(ticker);
  } catch (error) {
    if (error instanceof CompanyNotFoundError) notFound();
    if (error instanceof UpstreamUnavailableError && error.code === 'sec_contact_missing') return null;
    throw error;
  }
}

export default async function ChartRoute({ params, searchParams }: Props) {
  const { ticker: tickerParam, card } = await params;
  const ticker = tickerFromParam(tickerParam);
  const page = await load(ticker);
  if (!page) return <SetupNeeded />;
  const id = cardFromParam(card);
  // An address for a chart this company does not have leads to its page, where the charts it has are.
  const exists = (view: 'quarterly' | 'annual') => cardsInOrder(page[view].cards).some((c) => c.id === id);
  if (!id || !exists('quarterly') || !exists('annual')) redirect(stockPath(ticker));
  const { view, range } = viewFromQuery((await searchParams) ?? {});
  return (
    <main className="mx-auto max-w-[1760px] px-5 pt-6 pb-24 sm:px-8 xl:px-12 sm:pt-10">
      <RememberStock ticker={page.company.ticker} />
      {/* The key resets the view and range when moving from one company to another. */}
      <ChartPage key={`${page.company.ticker}-${id}`} page={page} cardId={id} initialView={view} initialRange={range} />
    </main>
  );
}
