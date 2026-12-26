'use client';

import { useState, type JSX } from 'react';
import type { Company } from '@/src/buyers/form13f';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { TITLE } from '@/src/ui/shell/type';
import { FundsPart } from './FundsPart';
import { InsidersPart } from './InsidersPart';

const PARTS = ['insiders', 'funds'] as const;

/** Who buys and sells with real money: the managers of the companies in the watchlist, or large funds. */
export function BuyersPanel({ companies }: { companies: Company[] }): JSX.Element {
  const t = useMessages().buyers;
  const [part, setPart] = useState<typeof PARTS[number]>('insiders');
  return (
    <>
      <h1 className={`${TITLE} lg:text-[48px]`}>{t.title}</h1>
      <p className="mt-4 max-w-[62ch] text-[17px] text-muted">{t.intro}</p>
      <div role="group" aria-label={t.show} className="mt-8 flex flex-wrap gap-x-7 border-b border-line">
        {PARTS.map((id) => (
          <button
            key={id} type="button" aria-pressed={part === id} onClick={() => setPart(id)}
            className={`-mb-px min-h-11 cursor-pointer border-b-[1.5px] text-[15px] ${part === id ? 'border-text font-semibold' : 'border-transparent text-muted hover:text-text'}`}
          >
            {t.parts[id]}
          </button>
        ))}
      </div>
      {part === 'insiders' ? <InsidersPart companies={companies} /> : <FundsPart companies={companies} />}
    </>
  );
}
