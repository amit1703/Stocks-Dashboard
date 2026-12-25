import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CompanyNotFoundError, getCompanyPage } from '@/src/server/company';
import { isFixtureMode, UpstreamUnavailableError } from '@/src/server/live';
import { voicesOnStock } from '@/src/server/voices';
import { assessStrength } from '@/src/strength/strength';
import { CompanyNews } from '@/src/ui/news/CompanyNews';
import { CompanyHeader } from '@/src/ui/shell/CompanyHeader';
import { Notices } from '@/src/ui/shell/Notices';
import { SetupNeeded } from '@/src/ui/shell/SetupNeeded';
import { ReviewCard } from '@/src/ui/stock/ReviewCard';
import { StockVoices } from '@/src/ui/voices/StockVoices';
import { StockView } from './StockView';
import { tickerFromParam } from './tickerFromParam';

export const dynamic = 'force-dynamic';

interface Props { params: Promise<{ ticker: string }>; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: tickerFromParam((await params).ticker) };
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

export default async function StockPage({ params }: Props) {
  const page = await load(tickerFromParam((await params).ticker));
  if (!page) return <SetupNeeded />;
  const hasResults = page.quarterly.periods.length > 0 || page.annual.periods.length > 0;
  // The sample pages are judged on the day they were made, or they would grow too old.
  const strength = assessStrength(page, isFixtureMode() ? new Date(page.fetchedAt) : new Date());
  const voices = voicesOnStock(page.company.ticker);
  return (
    <main className="mx-auto max-w-[1296px] space-y-6 px-5 pb-24 sm:px-8 xl:px-12">
      <CompanyHeader page={page} />
      <Notices notices={page.notices} />
      <StockView
        key={page.company.ticker} page={page} strength={strength}
        review={hasResults && <ReviewCard ticker={page.company.ticker} />}
        voices={voices.length > 0 && <StockVoices people={voices} />}
        news={<CompanyNews ticker={page.company.ticker} />}
      />
    </main>
  );
}
