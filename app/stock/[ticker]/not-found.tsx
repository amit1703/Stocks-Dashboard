'use client';

import { useParams } from 'next/navigation';
import { SearchBox } from '@/src/ui/shell/SearchBox';
import { tickerFromParam } from './tickerFromParam';

export default function StockNotFound() {
  const { ticker } = useParams<{ ticker: string }>();
  return (
    <main className="mx-auto max-w-[1280px] space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Company not found</h1>
      <p className="break-words text-muted">
        {`We could not find "${tickerFromParam(ticker)}". Check the symbol and try again.`}
      </p>
      <div className="max-w-md"><SearchBox /></div>
    </main>
  );
}
