'use client';

import { useMessages } from '@/src/i18n/LanguageProvider';
import { NewsPanel } from '@/src/ui/news/NewsPanel';
import { WatchlistPanel } from '@/src/ui/shell/WatchlistPanel';

export default function Home() {
  const t = useMessages();
  return (
    <main className="mx-auto grid max-w-[1760px] gap-x-20 gap-y-16 px-5 py-8 sm:px-8 xl:px-12 sm:py-12 xl:grid-cols-2">
      <div>
        {/* Where the news is below the watchlist and not beside it. */}
        <p className="mb-6 xl:hidden"><a href="#news" className="inline-block py-2 text-muted underline hover:text-text">{t.goToNews}</a></p>
        <WatchlistPanel />
      </div>
      <div id="news" className="scroll-mt-32"><NewsPanel beside /></div>
    </main>
  );
}
