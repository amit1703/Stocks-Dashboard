import type { JSX } from 'react';
import { CARD_DEFS } from '@/src/contract/ids';
import type { CardData } from '@/src/contract/types';

export function NotReportedList({ cards }: { cards: CardData[] }): JSX.Element | null {
  if (cards.length === 0) return null;
  return (
    <section aria-labelledby="not-reported" className="rounded-lg border border-panel-border p-4 text-sm">
      <h2 id="not-reported" className="font-semibold">Not reported by this company</h2>
      <p className="mt-1 text-muted">{cards.map((c) => CARD_DEFS[c.id].title).join(', ')}</p>
    </section>
  );
}
