'use client';

import type { JSX } from 'react';
import type { CardData } from '@/src/contract/types';
import { cardTitle } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';

export function NotReportedList({ cards }: { cards: CardData[] }): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  if (cards.length === 0) return null;
  return (
    <section aria-labelledby="not-reported" className="border-t border-panel-border pt-4 text-sm">
      <h2 id="not-reported" className="font-semibold">{t.notReported}</h2>
      <p className="mt-1 text-muted">{cards.map((c) => cardTitle(c.id, lang)).join(', ')}</p>
    </section>
  );
}
