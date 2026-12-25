import { costOf, isPriced } from './prices';

const MILLION = 1_000_000;

test('the tokens of an answer cost what Google asks for the model', () => {
  expect(costOf('gemini-3.5-flash-lite', { input: MILLION, audio: 0, output: MILLION })).toBeCloseTo(2.8);
});

test('sound has a price of its own in some models', () => {
  expect(costOf('gemini-3.1-flash-lite', { input: MILLION, audio: MILLION, output: 0 })).toBeCloseTo(0.5);
});

test('a version of a model has the price of the model, and a lite model never that of the full one', () => {
  const tokens = { input: MILLION, audio: 0, output: 0 };
  expect(costOf('gemini-3.5-flash-lite-001', tokens)).toBeCloseTo(0.3);
  expect(costOf('gemini-3-flash-preview', tokens)).toBeCloseTo(0.5);
});

test('a model without a known price counts as the dearest one, so that the limit is not passed', () => {
  expect(isPriced('gemini-9')).toBe(false);
  expect(isPriced('gemini-3.5-flash-lite')).toBe(true);
  expect(costOf('gemini-9', { input: MILLION, audio: 0, output: MILLION })).toBeCloseTo(24);
});
