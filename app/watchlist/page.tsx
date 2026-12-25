import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { WatchlistPanel } from '@/src/ui/shell/WatchlistPanel';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].watchlist };
}

export default function WatchlistPage() {
  return (
    <main className="mx-auto max-w-[1760px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12">
      <WatchlistPanel />
    </main>
  );
}
