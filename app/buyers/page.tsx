import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { watchedCompanies } from '@/src/server/buyers';
import { BuyersPanel } from '@/src/ui/buyers/BuyersPanel';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].buyers.title };
}

/** What insiders and large funds did with real money, by their reports to the SEC. */
export default function BuyersPage() {
  return (
    <main className="mx-auto max-w-[1296px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12">
      <BuyersPanel companies={watchedCompanies()} />
    </main>
  );
}
