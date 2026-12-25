import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { samplePage } from '@/fixtures/technical/samplePage';
import { HoverLegend } from './HoverLegend';
import { LevelsList } from './LevelsList';
import { DEFAULT_ON } from './overlays';
import { OverlaySwitches } from './OverlaySwitches';
import { ReadoutTable } from './ReadoutTable';
import { RulesPanel } from './RulesPanel';
import * as api from './technicalApi';

vi.mock('./technicalApi');
vi.mock('next/navigation', () => ({ useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));
const page = samplePage('NVDA', '1d');
beforeEach(() => { vi.mocked(api.addMark).mockResolvedValue({ id: 1, ticker: 'NVDA', kind: 'level', value: 1 }); });
afterEach(() => vi.resetAllMocks());

test('Anchored VWAP has a switch only when the owner has started one', () => {
  const { rerender } = render(<OverlaySwitches timeframe="1d" hasAnchors={false} on={DEFAULT_ON} onChange={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Anchored VWAP' })).not.toBeInTheDocument();
  rerender(<OverlaySwitches timeframe="1d" hasAnchors on={DEFAULT_ON} onChange={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Anchored VWAP' })).toHaveAttribute('aria-pressed', 'true');
});

test('a switch removes its overlay, and keeps those of the other timeframes', async () => {
  const onChange = vi.fn();
  render(<OverlaySwitches timeframe="1h" hasAnchors={false} on={DEFAULT_ON} onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: 'EMA 9' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(DEFAULT_ON.filter((id) => id !== 'ema9'));
});

test('levels are listed by price, with the price between resistance and support', () => {
  render(<LevelsList page={page} marks={[]} onChanged={vi.fn()} />);
  const rows = screen.getAllByRole('row').slice(1).map((row) => row.dataset.testid);
  expect(rows).toEqual(['level-row', 'price-row', 'level-row']);
  const [resistance, support] = screen.getAllByTestId('level-row');
  expect(resistance).toHaveTextContent('R1');
  expect(support).toHaveTextContent('S1');
});

test('Hide saves the price of the level, then reports the change', async () => {
  const onChanged = vi.fn();
  render(<LevelsList page={page} marks={[]} onChanged={onChanged} />);
  await userEvent.click(screen.getAllByRole('button', { name: /^Hide/ })[0]);
  expect(api.addMark).toHaveBeenCalledExactlyOnceWith('NVDA', 'hiddenLevel', page.levels[0].price);
  await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
});

test('a change that is not saved says so, and is not reported', async () => {
  vi.mocked(api.addMark).mockRejectedValue(new Error('down'));
  const onChanged = vi.fn();
  render(<LevelsList page={page} marks={[]} onChanged={onChanged} />);
  await userEvent.click(screen.getAllByRole('button', { name: /^Hide/ })[0]);
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved');
  expect(onChanged).not.toHaveBeenCalled();
});

test('a level of the owner is added and removed, and a hidden one restored', async () => {
  const manual = { ...page.levels[1], id: 'mine', origin: 'manual' as const, markId: 5, touches: [] };
  render(<LevelsList page={{ ...page, levels: [manual] }} marks={[{ id: 9, ticker: 'NVDA', kind: 'hiddenLevel', value: 210 }]} onChanged={vi.fn()} />);
  await userEvent.type(screen.getByLabelText('Price of a new level'), '199.5{Enter}');
  expect(api.addMark).toHaveBeenCalledWith('NVDA', 'level', 199.5);
  await userEvent.click(screen.getByRole('button', { name: /^Remove/ }));
  expect(api.removeMark).toHaveBeenCalledWith('NVDA', 5);
  await userEvent.click(screen.getByRole('button', { name: 'Restore the level at $210.00' }));
  expect(api.removeMark).toHaveBeenCalledWith('NVDA', 9);
});

test('the rules panel changes one setting and keeps the other', async () => {
  const onChange = vi.fn();
  render(<RulesPanel settings={{ pivotStrength: 5, channelBars: 120 }} onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: 'Fewer' }));
  expect(onChange).toHaveBeenLastCalledWith({ pivotStrength: 8, channelBars: 120 });
  await userEvent.click(screen.getByRole('button', { name: '3 months' }));
  expect(onChange).toHaveBeenLastCalledWith({ pivotStrength: 5, channelBars: 60 });
});

test('a figure that needs more history says so, and a missing channel or level has its own words', () => {
  const readout = {
    ...page.readout, pctFrom: { ...page.readout.pctFrom, sma200w: null }, channelPosition: null, nearestSupport: null,
    trend: { ...page.readout.trend, short: 'down' as const },
  };
  render(<ReadoutTable readout={readout} currency="USD" />);
  const value = (label: string) => screen.getByText(label).nextElementSibling;
  expect(value('200-week average')).toHaveTextContent('not enough history');
  expect(value('200-day average')).toHaveTextContent('+8.1%');
  expect(value('Place in the channel (0% bottom, 100% top)')).toHaveTextContent('no clear channel');
  expect(value('Nearest support')).toHaveTextContent('none near the price');
  expect(within(value('Short') as HTMLElement).getByText('Down')).toHaveClass('text-neg');
});

test('two VWAPs of the owner are told apart by where they start', () => {
  const custom = (anchorT: number) => ({ ...page.anchoredVwaps[0], id: `custom-${anchorT}`, anchorT });
  const [first, second] = [Date.UTC(2026, 11, 1) / 1000, Date.UTC(2026, 11, 2, 15, 30) / 1000];
  render(<HoverLegend page={{ ...page, anchoredVwaps: [custom(first), custom(second)] }} on={new Set(DEFAULT_ON)} candle={null} />);
  expect(screen.getByText('VWAP from Dec 1, 2026')).toBeInTheDocument();
  expect(screen.getByText('VWAP from Dec 2, 2026, 10:30')).toBeInTheDocument();
});

test('the legend shows the hovered candle, and the last one otherwise', () => {
  const on = new Set(DEFAULT_ON);
  const { rerender } = render(<HoverLegend page={page} on={on} candle={null} />);
  expect(screen.getByText('Dec 24, 2026')).toBeInTheDocument();
  expect(screen.getByText('200-day average')).toBeInTheDocument();
  const hovered = page.candles[page.candles.length - 2];
  rerender(<HoverLegend page={page} on={new Set(DEFAULT_ON.filter((id) => id !== 'sma200d'))} candle={hovered} />);
  expect(screen.getByText('Dec 23, 2026')).toBeInTheDocument();
  expect(screen.getByText(`$${hovered.c.toFixed(2)}`)).toBeInTheDocument();
  expect(screen.queryByText('200-day average')).not.toBeInTheDocument();
});
