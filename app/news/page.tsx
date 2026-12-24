import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { NewsPanel } from '@/src/ui/news/NewsPanel';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].news };
}

/** The news on a page of its own. The home page shows the same news beside the watchlist. */
export default function NewsPage() {
  return (
    <main className="mx-auto max-w-[1760px] px-5 py-8 sm:px-8 sm:py-12 xl:px-12">
      <NewsPanel heading="h1" />
    </main>
  );
}
