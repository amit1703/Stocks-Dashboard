import type { NewsCategory, NewsStory } from './types';

/** The filters of the news screen, in their order. The summaries use the same ones. */
export const CATEGORIES: { id: NewsCategory; keep: (story: NewsStory) => boolean }[] = [
  { id: 'all', keep: () => true },
  { id: 'stocks', keep: (story) => story.tickers.length > 0 },
  { id: 'macro', keep: (story) => story.topics.includes('macro') || story.topics.includes('policy') },
  { id: 'ai', keep: (story) => story.topics.includes('ai') },
];
