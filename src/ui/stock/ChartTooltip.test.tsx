import { render, screen } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { ChartTooltip } from './ChartTooltip';

const { periods, cards } = loadSamplePage('NVDA')!.quarterly;
const card = structuredClone(cards.find((c) => c.id === 'earnings')!);
const last = periods.at(-1)!;

test('shows the period, every series and its changes', () => {
  render(<ChartTooltip active label={last.key} card={card} periods={periods} currency="USD" />);
  expect(screen.getByText('Q3 FY27')).toBeInTheDocument();
  expect(screen.getByText('Aug–Oct 2026')).toBeInTheDocument();
  expect(screen.getByText('Net income')).toBeInTheDocument();
  expect(screen.getByText('Diluted EPS')).toBeInTheDocument();
  expect(screen.getAllByTestId('change-YoY')).toHaveLength(2);
});

test('shows a missing change as a dash and explains the flags', () => {
  const one = { ...card, series: [structuredClone(card.series[0])] };
  Object.assign(one.series[0].points.at(-1)!, { yoy: null, flags: ['derived', 'possibleSplit'] });
  render(<ChartTooltip active label={last.key} card={one} periods={periods} currency="USD" />);
  expect(screen.getByTestId('change-YoY')).toHaveTextContent('—');
  expect(screen.getByText('Calculated from year-to-date figures')).toBeInTheDocument();
  expect(screen.getByText('Possible unadjusted stock split')).toBeInTheDocument();
});

test('annual periods have no QoQ', () => {
  const { periods: years, cards: annual } = loadSamplePage('NVDA')!.annual;
  render(<ChartTooltip active label={years.at(-1)!.key} card={annual[0]} periods={years} currency="USD" />);
  expect(screen.queryByText('QoQ')).not.toBeInTheDocument();
});

test('renders nothing while inactive', () => {
  const { container } = render(<ChartTooltip card={card} periods={periods} currency="USD" />);
  expect(container).toBeEmptyDOMElement();
});
