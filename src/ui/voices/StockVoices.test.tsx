import { render, screen } from '@testing-library/react';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { PersonOnStock } from '@/src/voices/types';
import { StockVoices } from './StockVoices';

const opinion = (mood: 'bullish' | 'bearish', en: string, day: number) => ({
  personId: 'a', mood, text: { en, he: `עברית ${day}` },
  link: { personId: 'a', title: `Video ${day}`, url: `https://www.youtube.com/watch?v=${day}&t=60s`, publishedAt: `2026-12-${day}T00:00:00.000Z` },
});
const people: PersonOnStock[] = [{ person: 'a', name: { en: 'Sample investor', he: 'משקיע לדוגמה' }, latest: opinion('bullish', 'Cheap now', 20), earlier: [opinion('bearish', 'Too expensive', 12)] }];

test('shows what a person thinks now, with the video, and earlier opinions folded', () => {
  render(<StockVoices people={people} />);
  expect(screen.getByRole('heading', { name: 'Sample investor Bullish' })).toBeInTheDocument();
  expect(screen.getByText('Cheap now')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Watch Sample investor: Video 20' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=20&t=60s');
  expect(screen.getByText('Too expensive').closest('details')).not.toHaveAttribute('open');
  expect(screen.getByRole('link', { name: 'More from them' })).toHaveAttribute('href', '/investors');
});

test('is in Hebrew', () => {
  render(<LanguageProvider lang="he"><StockVoices people={people} /></LanguageProvider>);
  expect(screen.getByRole('heading', { name: 'משקיע לדוגמה שורי' })).toBeInTheDocument();
  expect(screen.queryByText('Cheap now')).not.toBeInTheDocument();
});

test('says so when nobody spoke about the stock', () => {
  render(<StockVoices people={[]} />);
  expect(screen.getByText('None of them spoke about this stock in the last 90 days.')).toBeInTheDocument();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});

test('a view that is too old is only under what was said before', () => {
  render(<StockVoices people={[{ ...people[0], latest: null }]} />);
  expect(screen.getByRole('heading', { name: 'Sample investor' })).toBeInTheDocument();
  expect(screen.getByText('No opinion from the last 30 days.')).toBeVisible();
  expect(screen.getByText('Too expensive').closest('details')).not.toHaveAttribute('open');
});
