import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { InterestingCharts } from '@/src/ui/technical/InterestingCharts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].technical.shell.nav.technical };
}

/** Technical without a stock in the address. */
export default function TechnicalPage() {
  return (
    <main className="mx-auto max-w-[1760px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12">
      <InterestingCharts />
    </main>
  );
}
