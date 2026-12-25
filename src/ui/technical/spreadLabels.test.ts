import { spreadLabels } from './spreadLabels';

test('labels with enough room stay at their places', () => {
  expect(spreadLabels([20, 60, 200], 20, 300)).toEqual([20, 60, 200]);
});

test('labels that would cover each other spread around their places', () => {
  expect(spreadLabels([100, 104], 20, 300)).toEqual([92, 112]);
});

test('a block that grows into its neighbour takes it in', () => {
  const placed = spreadLabels([80, 100, 104, 106], 20, 300);
  placed.slice(1).forEach((y, i) => expect(y - placed[i]).toBeGreaterThanOrEqual(20));
  expect(placed.reduce((sum, y) => sum + y, 0) / 4).toBeCloseTo(97.5);
});

test('labels stay inside the room', () => {
  expect(spreadLabels([2, 5], 20, 300)).toEqual([10, 30]);
  expect(spreadLabels([295, 299], 20, 300)).toEqual([270, 290]);
});
