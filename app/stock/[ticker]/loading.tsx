'use client';

import { useMessages } from '@/src/i18n/LanguageProvider';

export default function StockLoading() {
  const t = useMessages();
  return (
    <main className="mx-auto max-w-[1760px] px-5 py-8 sm:px-8 xl:px-12">
      <p role="status" className="text-muted">{t.loadingCompany}</p>
    </main>
  );
}
