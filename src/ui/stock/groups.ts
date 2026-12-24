import type { CardId } from '@/src/contract/ids';
import type { CardData } from '@/src/contract/types';
import type { Messages } from '@/src/i18n/messages';

interface CardRow { size: 'lead' | 'wide' | 'half'; ids: CardId[]; }
type GroupId = keyof Messages['groups'];
interface CardGroup { id: GroupId; rows: CardRow[]; }

/** How the cards are laid out: the ones to read first get the most room. The order is that of CARD_IDS. */
const CARD_GROUPS: CardGroup[] = [
  { id: 'growth', rows: [
    { size: 'lead', ids: ['revenue'] },
    { size: 'wide', ids: ['revenueGrowth'] },
  ] },
  { id: 'profitability', rows: [
    { size: 'wide', ids: ['margins'] },
    { size: 'wide', ids: ['earnings'] },
  ] },
  { id: 'cash', rows: [
    { size: 'lead', ids: ['freeCashFlow'] },
    { size: 'wide', ids: ['capex'] },
    { size: 'half', ids: ['rnd', 'sbc'] },
  ] },
  { id: 'balance', rows: [
    { size: 'wide', ids: ['cashDebt'] },
    { size: 'half', ids: ['shares', 'inventory'] },
  ] },
  { id: 'price', rows: [
    { size: 'wide', ids: ['valuation'] },
  ] },
];

export interface LaidOutCard { card: CardData; size: CardRow['size']; }
export interface LaidOutGroup { id: GroupId; rows: LaidOutCard[][]; }

/** The groups that have something to show. A card left alone in a row of two takes the whole row. */
export function layOutCards(cards: CardData[]): LaidOutGroup[] {
  const shown = new Map(cards.filter((c) => c.status !== 'notReported').map((c) => [c.id, c]));
  return CARD_GROUPS.map(({ id, rows }) => ({
    id,
    rows: rows.map(({ size, ids }) => {
      const present = ids.flatMap((cardId) => shown.get(cardId) ?? []);
      return present.map((card) => ({ card, size: size === 'half' && present.length === 1 ? 'wide' as const : size }));
    }).filter((row) => row.length > 0),
  })).filter((group) => group.rows.length > 0);
}
