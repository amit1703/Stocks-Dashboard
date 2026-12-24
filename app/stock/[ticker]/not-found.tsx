'use client';

import { useParams } from 'next/navigation';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { SearchBox } from '@/src/ui/shell/SearchBox';
import { tickerFromParam } from './tickerFromParam';

export default function StockNotFound() {
  const t = useMessages();
  const { ticker } = useParams<{ ticker: string }>();
  return (
    <main className="mx-auto max-w-[1360px] space-y-4 px-4 py-8 sm:px-8">
      <h1 className="font-serif text-4xl font-medium">{t.notFound}</h1>
      <p className="break-words text-muted">{t.notFoundBody(tickerFromParam(ticker))}</p>
      <div className="max-w-md"><SearchBox /></div>
    </main>
  );
}
