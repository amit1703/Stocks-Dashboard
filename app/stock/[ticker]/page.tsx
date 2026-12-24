import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CompanyNotFoundError, getCompanyPage } from '@/src/server/company';
import { CompanyHeader } from '@/src/ui/shell/CompanyHeader';
import { Notices } from '@/src/ui/shell/Notices';
import { StockView } from './StockView';
import { tickerFromParam } from './tickerFromParam';

export const dynamic = 'force-dynamic';

interface Props { params: Promise<{ ticker: string }>; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: tickerFromParam((await params).ticker) };
}

async function load(ticker: string) {
  try {
    return await getCompanyPage(ticker);
  } catch (error) {
    if (error instanceof CompanyNotFoundError) notFound();
    throw error;
  }
}

export default async function StockPage({ params }: Props) {
  const page = await load(tickerFromParam((await params).ticker));
  return (
    <main className="mx-auto max-w-[1360px] space-y-6 px-4 py-8 sm:px-8">
      <CompanyHeader page={page} />
      <Notices notices={page.notices} />
      {/* The key resets the view and range when moving from one company to another. */}
      <StockView key={page.company.ticker} page={page} />
    </main>
  );
}
