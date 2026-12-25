import { inSetupOrder, type InterestingStock } from './interesting';
import type { SetupGroup } from './setups';

const stock = (ticker: string, group: SetupGroup, own = false, strong = false) => ({ ticker, group, own, strong }) as InterestingStock;

test('the watchlist comes first, then the strong companies, then the others, and breakouts first in each', () => {
  const given = [
    stock('other', 'breakout'), stock('strong average', 'average', false, true), stock('own support', 'nearSupport', true),
    stock('strong breakout', 'breakout', false, true), stock('own and strong', 'momentum', true, true),
  ];
  expect(inSetupOrder(given).map(({ ticker }) => ticker)).toEqual(['own and strong', 'own support', 'strong breakout', 'strong average', 'other']);
  expect(given[0].ticker).toBe('other');
});
