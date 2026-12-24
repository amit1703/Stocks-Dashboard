import type { CardId } from '@/src/contract/ids';
import type { CardData } from '@/src/contract/types';
import type { Messages } from '@/src/i18n/messages';

type GroupId = keyof Messages['groups'];

/** The charts in reading order, under the questions they answer. The order is that of CARD_IDS. */
const CARD_GROUPS: { id: GroupId; cards: CardId[] }[] = [
  { id: 'growth', cards: ['revenue', 'revenueGrowth'] },
  { id: 'profitability', cards: ['margins', 'earnings'] },
  { id: 'cash', cards: ['freeCashFlow', 'capex', 'rnd', 'sbc'] },
  { id: 'balance', cards: ['cashDebt', 'shares', 'inventory'] },
  { id: 'price', cards: ['valuation'] },
];

export interface LaidOutGroup { id: GroupId; cards: CardData[]; }

/** The groups that have something to show. */
export function layOutCards(cards: CardData[]): LaidOutGroup[] {
  const shown = new Map(cards.filter((c) => c.status !== 'notReported').map((c) => [c.id, c]));
  return CARD_GROUPS
    .map(({ id, cards: ids }) => ({ id, cards: ids.flatMap((cardId) => shown.get(cardId) ?? []) }))
    .filter((group) => group.cards.length > 0);
}

/** The charts a company has, in the order of the page. */
export const cardsInOrder = (cards: CardData[]): CardData[] => layOutCards(cards).flatMap((group) => group.cards);
