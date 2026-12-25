import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { samplePage } from '@/fixtures/technical/samplePage';
import { stripIsolates } from '@/src/i18n/bidi';
import { CandleFigures, LineFigures } from './CandleFigures';
import { LayersMenu } from './LayersMenu';
import { LevelsList } from './LevelsList';
import { DEFAULT_ON } from './overlays';
import { ReadoutTable } from './ReadoutTable';
import { RulesPanel } from './RulesPanel';
import * as api from './technicalApi';

vi.mock('./technicalApi');
vi.mock('next/navigation', () => ({ useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));
const page = samplePage('NVDA', '1d');
beforeEach(() => { vi.mocked(api.addMark).mockResolvedValue({ id: 1, ticker: 'NVDA', kind: 'level', value: 1 }); });
afterEach(() => vi.resetAllMocks());

const layers = (props: Partial<ComponentProps<typeof LayersMenu>> = {}) => (
  <LayersMenu timeframe="1d" on={DEFAULT_ON} onChange={vi.fn()} anchors={[]} onRemoveAnchor={vi.fn()} levels={[]} onToggleLevel={vi.fn()} onNewAnchor={vi.fn()} busy={false} page={page} candle={null} reportedAt={null} {...props} />
);
const anchor = { id: 3, ticker: 'NVDA', kind: 'anchor' as const, value: Date.UTC(2026, 11, 1) / 1000 };

test('the layers open from one button, and close on Escape or a press elsewhere', async () => {
  render(layers());
  const button = screen.getByRole('button', { name: /^Layers/ });
  expect(button).toHaveTextContent('9/12');
  expect(screen.queryByRole('button', { name: 'EMA 9' })).not.toBeInTheDocument();
  await userEvent.click(button);
  expect(screen.getByRole('button', { name: 'EMA 9' })).toHaveTextContent(/\$\d/);
  expect(screen.getByRole('button', { name: 'Channel' })).toHaveTextContent('off');
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('button', { name: 'EMA 9' })).not.toBeInTheDocument();
  expect(button).toHaveFocus();
  await userEvent.click(button);
  await userEvent.click(document.body);
  expect(screen.queryByRole('button', { name: 'EMA 9' })).not.toBeInTheDocument();
});

test('Anchored VWAP has a switch only when the owner has started one, which can be removed there', async () => {
  const onRemoveAnchor = vi.fn();
  const { rerender } = render(layers());
  await userEvent.click(screen.getByRole('button', { name: /^Layers/ }));
  expect(screen.queryByRole('button', { name: 'Anchored VWAP' })).not.toBeInTheDocument();
  rerender(layers({ anchors: [anchor], onRemoveAnchor }));
  expect(screen.getByRole('button', { name: 'Anchored VWAP' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'Remove the VWAP from Dec 1, 2026' }));
  expect(onRemoveAnchor).toHaveBeenCalledExactlyOnceWith(anchor);
});

test('a switch removes its overlay, and keeps those of the other timeframes', async () => {
  const onChange = vi.fn();
  render(layers({ timeframe: '1h', onChange }));
  await userEvent.click(screen.getByRole('button', { name: /^Layers/ }));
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

test('a weak level is marked and takes no number, and a side without a level says why', () => {
  const [resistance] = page.levels;
  const weak = { ...resistance, id: 'weak', price: resistance.price * 1.01, weak: true as const };
  const { rerender } = render(<LevelsList page={{ ...page, levels: [weak, resistance] }} marks={[]} onChanged={vi.fn()} />);
  const rows = screen.getAllByTestId('level-row');
  expect(rows[0]).toHaveTextContent(/^R \$[\d.]+ weak/);
  expect(rows[1]).toHaveTextContent(/^R1 /);
  expect(screen.getByText('There is no support below the price.')).toBeInTheDocument();
  const atHigh = { ...page.readout, high52w: { price: 1, pctAway: 1.2 } };
  rerender(<LevelsList page={{ ...page, levels: [], hiddenLevels: [page.levels[1]], readout: atHigh }} marks={[]} onChanged={vi.fn()} />);
  expect(screen.getByText(/^There is no resistance above the price, because the stock is at its high/)).toBeInTheDocument();
  expect(screen.queryByText(/no support/)).toBeNull();   // it is there, and hidden
});

test('every column of the levels has a heading, also the one with the buttons', () => {
  render(<LevelsList page={page} marks={[]} onChanged={vi.fn()} />);
  expect(screen.getAllByRole('columnheader').map((heading) => heading.textContent)).toEqual(['Level', 'From the price', 'Touches', 'Last touch', 'Actions']);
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

test('a figure that needs more history says so, a missing channel has its own words, and distances say which way they run', () => {
  const readout = {
    ...page.readout, pctFrom: { ...page.readout.pctFrom, sma200w: null }, channelPosition: null,
    close: 60, high52w: { price: 100, pctAway: 66.7 }, low52w: { price: 50, pctAway: -16.7 },
    trend: { ...page.readout.trend, short: 'down' as const },
  };
  render(<ReadoutTable readout={readout} currency="USD" />);
  const value = (label: string) => screen.getByText(label).nextElementSibling;
  expect(value('200-week average')).toHaveTextContent('not enough history');
  expect(value('200-day average')).toHaveTextContent(/^\u2066?8\.1%\u2069? above it$/);
  expect(value('Place in the channel (0% bottom, 100% top)')).toHaveTextContent('no clear channel');
  expect(stripIsolates(value('52-week high')!.textContent!)).toBe('$100.00 40.0% below the high');
  expect(stripIsolates(value('52-week low')!.textContent!)).toBe('$50.00 20.0% above the low');
  // The levels have a table of their own.
  expect(screen.queryByText(/nearest/i)).not.toBeInTheDocument();
  expect(within(value('Short') as HTMLElement).getByText('Down')).toHaveClass('text-neg');
});

test('two VWAPs of the owner are told apart by where they start', () => {
  const custom = (anchorT: number) => ({ ...page.anchoredVwaps[0], id: `custom-${anchorT}`, anchorT });
  const [first, second] = [Date.UTC(2026, 11, 1) / 1000, Date.UTC(2026, 11, 2, 15, 30) / 1000];
  render(<LineFigures page={{ ...page, anchoredVwaps: [custom(first), custom(second)] }} on={new Set(DEFAULT_ON)} candle={page.candles[0]} reported={false} />);
  expect(screen.getByText('VWAP from Dec 1, 2026')).toBeInTheDocument();
  expect(screen.getByText('VWAP from Dec 2, 2026, 10:30')).toBeInTheDocument();
});

test('the date and the figures of a candle are one list, each with its name', () => {
  render(<CandleFigures page={page} candle={page.candles[5]} />);
  const list = screen.getByTestId('candle-figures');
  expect(list.tagName).toBe('DL');
  expect(list).not.toHaveClass('contents');
  expect([...list.querySelectorAll('dt')].map((name) => name.textContent)).toEqual(['Date', 'Close', 'Change', 'Open', 'High', 'Low', 'Volume']);
});

test('the figures are those of the candle that is pointed at', () => {
  const hovered = page.candles[page.candles.length - 2];
  render(<CandleFigures page={page} candle={hovered} />);
  expect(screen.getByText('Dec 23, 2026')).toBeInTheDocument();
  expect(screen.getByText(`$${hovered.c.toFixed(2)}`)).toBeInTheDocument();
});

test('the values over the chart are those of the lines that are on', () => {
  const candle = page.candles[page.candles.length - 2];
  const { rerender } = render(<LineFigures page={page} on={new Set(DEFAULT_ON)} candle={candle} reported={false} />);
  expect(screen.getByText('200-day average')).toBeInTheDocument();
  rerender(<LineFigures page={page} on={new Set(DEFAULT_ON.filter((id) => id !== 'sma200d'))} candle={candle} reported={false} />);
  expect(screen.queryByText('200-day average')).not.toBeInTheDocument();
});
