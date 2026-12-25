import { getGlossary } from '@/src/explain/terms';
import { render, screen, within } from '@testing-library/react';
import { GlossaryList } from './GlossaryList';

test('says the glossary is being written when it is empty', () => {
  render(<GlossaryList entries={[]} />);
  expect(screen.getByText('The glossary is being written.')).toBeInTheDocument();
});

test('each entry shows its long text and can be linked to by id', () => {
  render(<GlossaryList entries={[{ id: 'yoy', term: 'YoY', short: 'Short text.', long: 'Long text.' }]} />);
  expect(screen.getByRole('heading', { level: 3, name: 'YoY' }).closest('#yoy')).toHaveTextContent('Long text.');
});

test('the terms of the reports, of the chart and of the market stand apart', () => {
  render(<GlossaryList entries={getGlossary('en')} />);
  const part = (name: string) => within(screen.getByRole('region', { name })).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
  expect(part('Fundamentals')).toEqual(expect.arrayContaining(['Revenue', 'P/E']));
  expect(part('Technical')).toEqual(expect.arrayContaining(['Support', 'Candle']));
  expect(part('Technical')).not.toContain('Revenue');
  expect(part('The market and opinions')).toEqual(expect.arrayContaining(['VIX', 'Bullish']));
  expect([...part('Fundamentals'), ...part('Technical'), ...part('The market and opinions')]).toHaveLength(getGlossary('en').length);
});
