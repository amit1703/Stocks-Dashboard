import { render, screen } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { assessStrength, type Strength } from '@/src/strength/strength';
import { StrengthChecks } from './StrengthChecks';

const strength = (change: Partial<Strength> = {}): Strength =>
  ({ ...assessStrength(loadSamplePage('NVDA')!, new Date('2026-12-24T12:00:00.000Z'))!, ...change });
const show = (change?: Partial<Strength>) => render(<StrengthChecks strength={strength(change)} />);
const check = (id: string) => screen.getByTestId(`check-${id}`);

test('shows the four checks with their result, and each leads to its charts', () => {
  show();
  expect(screen.getAllByTestId(/^check-/).map((item) => item.dataset.testid)).toEqual(['check-growth', 'check-margin', 'check-cashFlow', 'check-debt']);
  expect(check('growth')).toHaveTextContent('GrowthPassesRevenue grew at least 10% in a year.');
  expect(check('margin')).toHaveAttribute('href', '#profitability');
  expect(screen.getByText('Passes 4 of 4')).toBeInTheDocument();
});

test('says why a check fails, and does not count one that could not be made', () => {
  show({ checks: { growth: 'failed', margin: 'failed', cashFlow: 'passed', debt: 'missing' }, growth: -0.1, margin: { metric: 'netMargin', value: 0.15 }, netCash: -5 });
  expect(check('growth')).toHaveTextContent('Does not passRevenue fell from a year ago.');
  expect(check('margin')).toHaveTextContent('Net profit is between 10% and 20% of revenue, without clear improvement.');
  expect(check('debt')).toHaveTextContent('Not checkedThere is no positive free cash flow to measure the debt against.');
  expect(screen.getByText('Passes 1 of 3')).toBeInTheDocument();
});

test('a check that does not fit this kind of company says so', () => {
  show({ checks: { growth: 'passed', margin: 'passed', cashFlow: 'notApplicable', debt: 'notApplicable' } });
  expect(check('debt')).toHaveTextContent('Not relevant');
  expect(screen.getByText('Passes 2 of 2')).toBeInTheDocument();
});

test('a debt that is not in the reports is not called low', () => {
  show({ netCash: null });
  expect(check('debt')).toHaveTextContent('No debt was found in the reports.');
});

test('names what got weaker in a company that passes everything', () => {
  show({ concerns: ['marginDown'] });
  expect(screen.getByText('Margin is down')).toBeInTheDocument();
});

test('figures that are too old are not judged', () => {
  show({ obstacles: [{ kind: 'outdated' }] });
  expect(screen.queryByTestId('check-growth')).toBeNull();
  expect(screen.getByText('The latest figures available are too old for the checks.')).toBeInTheDocument();
});
