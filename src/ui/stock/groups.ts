import type { CardId } from '@/src/contract/ids';
import type { CardData } from '@/src/contract/types';
import type { Messages } from '@/src/i18n/messages';

export type GroupId = keyof Messages['groups'];

/** The charts in reading order, under the questions they answer. The order is that of CARD_IDS. */
const CARD_GROUPS: { id: GroupId; cards: CardId[] }[] = [
  { id: 'growth', cards: ['revenue', 'revenueGrowth', 'backlog'] },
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

/** What the stock page draws: valuation has no history, so it stands in the tiles. The lead of a group is its first chart with figures. */
export function chartGroups(cards: CardData[]): { id: GroupId; lead: CardData; rest: CardData[] }[] {
  return layOutCards(cards).filter(({ id }) => id !== 'price').map(({ id, cards: all }) => {
    const lead = all.find((card) => card.status !== 'unavailable') ?? all[0];
    return { id, lead, rest: all.filter((card) => card !== lead) };
  });
}

/** The charts a company has, in the order of the page. */
export const cardsInOrder = (cards: CardData[]): CardData[] => layOutCards(cards).flatMap((group) => group.cards);
