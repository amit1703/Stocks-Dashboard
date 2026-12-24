'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type JSX } from 'react';
import type { NewsFeed, NewsStory } from '@/src/news/types';
import { stockPath } from '@/src/ui/shell/paths';
import { fetchStoredNews, updateNews } from './newsApi';

const FILTERS = [
  { id: 'all', label: 'All', keep: () => true },
  { id: 'stocks', label: 'My stocks', keep: (story: NewsStory) => story.tickers.length > 0 },
  { id: 'macro', label: 'Macro', keep: (story: NewsStory) => story.topics.includes('macro') || story.topics.includes('policy') },
  { id: 'ai', label: 'AI', keep: (story: NewsStory) => story.topics.includes('ai') },
] as const;
type FilterId = (typeof FILTERS)[number]['id'];

const SHORT = 10;
const TIME = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

function when(iso: string, now = new Date()): string {
  const date = new Date(iso);
  return date.toDateString() === now.toDateString() ? TIME.format(date) : `${DAY.format(date)}, ${TIME.format(date)}`;
}

const external = { target: '_blank', rel: 'noopener noreferrer' };

function Story({ story }: { story: NewsStory }): JSX.Element {
  return (
    <li className="py-4">
      <a href={story.url} {...external} className="line-clamp-3 font-serif text-lg leading-snug hover:underline">{story.title}</a>
      {story.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{story.summary}</p>}
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        {story.tickers.map((ticker) => (
          <Link key={ticker} href={stockPath(ticker)} className="font-medium text-text hover:underline">{ticker}</Link>
        ))}
        <span>{story.publisher}</span>
        <time dateTime={story.publishedAt}>{when(story.publishedAt)}</time>
      </p>
      {story.others.length > 0 && (
        <details className="mt-1 text-sm text-muted">
          <summary className="cursor-pointer hover:text-text">Also in {story.others.length} more</summary>
          <ul className="mt-1 space-y-1 ps-4">
            {story.others.map((other) => (
              <li key={other.url}><a href={other.url} {...external} className="hover:underline">{other.publisher}: {other.title}</a></li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function Section({ title, stories }: { title: string; stories: NewsStory[] }): JSX.Element | null {
  const [open, setOpen] = useState(false);
  if (stories.length === 0) return null;
  return (
    <section aria-label={title} className="mt-6">
      <h3 className="border-b border-panel-border pb-2 text-sm text-muted">{title} ({stories.length})</h3>
      <ul className="divide-y divide-panel-border">
        {(open ? stories : stories.slice(0, SHORT)).map((story) => <Story key={story.id} story={story} />)}
      </ul>
      {stories.length > SHORT && (
        <button type="button" onClick={() => setOpen(!open)} className="cursor-pointer py-2 text-sm text-muted underline hover:text-text">
          {open ? 'Show fewer' : `Show ${stories.length - SHORT} more`}
        </button>
      )}
    </section>
  );
}

export function NewsPanel(): JSX.Element {
  const [feed, setFeed] = useState<NewsFeed | null>(null);
  const [filter, setFilter] = useState<FilterId>('all');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  function update(force: boolean) {
    setLoading(true);
    setFailed(false);
    return updateNews(force).then(setFeed, () => setFailed(true)).finally(() => setLoading(false));
  }

  useEffect(() => {
    if (started.current) return; // React runs effects twice in development
    started.current = true;
    // What is stored shows at once, while the update runs.
    fetchStoredNews().then((stored) => setFeed((current) => current ?? stored), () => {});
    void update(false);
  }, []);

  const { keep } = FILTERS.find(({ id }) => id === filter)!;
  const stories = feed?.stories.filter(keep) ?? [];
  const filings = filter === 'all' || filter === 'stocks' ? feed?.filings ?? [] : [];
  const problems = feed?.sources.filter((source) => !source.ok) ?? [];
  const empty = feed && !loading && stories.length === 0 && filings.length === 0;

  return (
    <section aria-labelledby="news-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="news-heading" className="font-serif text-4xl font-medium sm:text-5xl">News</h2>
        <p className="flex items-center gap-4 text-sm text-muted">
          {feed?.updatedAt && <span>Updated {when(feed.updatedAt)}</span>}
          <button
            type="button" disabled={loading} onClick={() => update(true)}
            className="min-h-10 cursor-pointer border border-panel-border px-4 text-text hover:border-rule disabled:cursor-default disabled:text-muted"
          >
            {loading ? 'Updating…' : 'Refresh'}
          </button>
        </p>
      </div>
      <p className="mt-2 max-w-[60ch] text-muted">Your companies, the economy, politics and AI. Every line links to its source.</p>

      <div className="mt-8 border-t-2 border-rule pt-3">
        <div role="group" aria-label="Show news about" className="flex flex-wrap gap-x-6">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
              className={`min-h-10 cursor-pointer border-b-2 ${filter === id ? 'border-text font-medium' : 'border-transparent text-muted hover:text-text'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {failed && <p role="alert" className="py-4 text-warn">The news could not be updated. Try again.</p>}
        {!feed && !failed && <p className="py-6 text-muted">Loading…</p>}
        {empty && <p className="py-6 text-lg">No news here from the last 7 days.</p>}
        {/* A new filter starts with short lists again. */}
        <div key={filter}>
          <Section title="New since your last visit" stories={stories.filter((story) => story.isNew)} />
          <Section title={feed?.newSince ? 'Earlier' : 'Latest'} stories={stories.filter((story) => !story.isNew)} />
          <Section title="Older company filings" stories={filings} />
        </div>
        {problems.length > 0 && (
          <ul className="mt-6 text-sm text-muted">
            {problems.map(({ source, name, note }) => <li key={source}>{name}: {note}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
