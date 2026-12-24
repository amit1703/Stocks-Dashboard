import type { CardId } from '@/src/contract/ids';
import type { CardData } from '@/src/contract/types';

interface CardRow { size: 'lead' | 'wide' | 'half'; ids: CardId[]; }
interface CardGroup { id: string; title: string; rows: CardRow[]; }

/** How the cards are laid out: the ones to read first get the most room. The order is that of CARD_IDS. */
const CARD_GROUPS: CardGroup[] = [
  { id: 'growth', title: 'Growth', rows: [
    { size: 'lead', ids: ['revenue'] },
    { size: 'wide', ids: ['revenueGrowth'] },
  ] },
  { id: 'profitability', title: 'Profitability', rows: [
    { size: 'wide', ids: ['margins'] },
    { size: 'wide', ids: ['earnings'] },
  ] },
  { id: 'cash', title: 'Cash and investment', rows: [
    { size: 'lead', ids: ['freeCashFlow'] },
    { size: 'wide', ids: ['capex'] },
    { size: 'half', ids: ['rnd', 'sbc'] },
  ] },
  { id: 'balance', title: 'Balance sheet and shares', rows: [
    { size: 'wide', ids: ['cashDebt'] },
    { size: 'half', ids: ['shares', 'inventory'] },
  ] },
  { id: 'price', title: 'Price against results', rows: [
    { size: 'wide', ids: ['valuation'] },
  ] },
];

export interface LaidOutCard { card: CardData; size: CardRow['size']; }
export interface LaidOutGroup { id: string; title: string; rows: LaidOutCard[][]; }

/** The groups that have something to show. A card left alone in a row of two takes the whole row. */
export function layOutCards(cards: CardData[]): LaidOutGroup[] {
  const shown = new Map(cards.filter((c) => c.status !== 'notReported').map((c) => [c.id, c]));
  return CARD_GROUPS.map(({ id, title, rows }) => ({
    id,
    title,
    rows: rows.map(({ size, ids }) => {
      const present = ids.flatMap((cardId) => shown.get(cardId) ?? []);
      return present.map((card) => ({ card, size: size === 'half' && present.length === 1 ? 'wide' as const : size }));
    }).filter((row) => row.length > 0),
  })).filter((group) => group.rows.length > 0);
}
