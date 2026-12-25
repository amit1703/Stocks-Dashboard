import type { Metadata } from 'next';
import { tickerFromParam } from '@/app/stock/[ticker]/tickerFromParam';
import { CompanyNews } from '@/src/ui/news/CompanyNews';
import { timeframeFromQuery } from '@/src/ui/shell/paths';
import { OpinionCard } from '@/src/ui/technical/OpinionCard';
import { TechnicalView } from '@/src/ui/technical/TechnicalView';

interface Props { params: Promise<{ ticker: string }>; searchParams?: Promise<{ tf?: string | string[]; view?: string | string[] }>; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: tickerFromParam((await params).ticker) };
}

export default async function TechnicalPage({ params, searchParams }: Props) {
  const ticker = tickerFromParam((await params).ticker);
  const query = (await searchParams) ?? {};
  return (
    <main className="mx-auto max-w-[1760px] px-5 pb-24 sm:px-8 xl:px-12">
      {/* The key starts anew when moving from one company to another. */}
      <TechnicalView key={ticker} ticker={ticker} timeframe={timeframeFromQuery(query)} focusOnSetup={query.view === 'setup'}>
        <OpinionCard ticker={ticker} />
        <CompanyNews ticker={ticker} />
      </TechnicalView>
    </main>
  );
}
