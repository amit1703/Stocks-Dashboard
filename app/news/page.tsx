import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { categoryFromQuery } from '@/src/ui/shell/paths';
import { NewsPanel } from '@/src/ui/news/NewsPanel';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].news };
}

/** All the news. The home page shows the first of it beside the watchlist, and leads here. */
export default async function NewsPage({ searchParams }: { searchParams: Promise<{ about?: string | string[] }> }) {
  return (
    <main className="mx-auto max-w-[1760px] px-5 py-8 sm:px-8 sm:py-12 xl:px-12">
      <NewsPanel initialFilter={categoryFromQuery(await searchParams)} />
    </main>
  );
}
