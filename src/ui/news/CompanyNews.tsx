'use client';

import { useEffect, useState, type JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import { translateFiling } from '@/src/i18n/filings';
import { dirOf } from '@/src/i18n/lang';
import { formatDay } from '@/src/i18n/labels';
import { translateNote } from '@/src/i18n/notes';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { CompanyNews as News } from '@/src/news/types';
import { LoadingRows } from '@/src/ui/shell/LoadingRows';
import { LABEL } from '@/src/ui/shell/type';
import { fetchCompanyNews } from './newsApi';
import { untranslatedReason } from './Story';

/** A few headlines about one company. The page never waits for them, and they never wait for their translation. */
export function CompanyNews({ ticker }: { ticker: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [news, setNews] = useState<News | null>(null);
  const [failed, setFailed] = useState(false);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    let current = true;
    const show = (next: News) => { if (current) setNews(next); };
    setFailed(false);
    fetchCompanyNews(ticker, lang).then((loaded) => {
      show(loaded);
      const waiting = loaded.stories.some((story) => untranslatedReason(story, lang, loaded, true) === 'waiting');
      if (!current || !waiting) return;
      setTranslating(true);
      // A headline that cannot be translated stays as it was published.
      fetchCompanyNews(ticker, lang, true).then(show, () => {}).finally(() => { if (current) setTranslating(false); });
    }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [ticker, lang]);

  const translations = lang === 'he' ? news?.translations ?? {} : {};
  return (
    <section aria-labelledby="company-news-title">
      <h2 id="company-news-title" className={LABEL}>{t.companyNews.title}</h2>
      {failed && !news && <p className="mt-4 text-muted">{t.companyNews.failed}</p>}
      {!failed && !news && <><p role="status" className="sr-only">{t.companyNews.loading}</p><LoadingRows rows={2} className="mt-3 max-w-[52rem]" /></>}
      {news?.stories.length === 0 && <p className="mt-4 text-muted">{t.companyNews.none}</p>}
      {news && news.stories.length > 0 && (
        <ul className="mt-3 max-w-[52rem] space-y-4">
          {news.stories.map((story) => {
            const translation = translations[story.id];
            const untranslated = news && untranslatedReason(story, lang, news, translating);
            const filing = story.kind === 'filing';
            const hebrew = translation !== undefined || (lang === 'he' && filing);
            return (
              <li key={story.id} dir={hebrew ? 'rtl' : 'ltr'}>
                <a
                  href={story.url} target="_blank" rel="noopener noreferrer" dir={hebrew ? 'rtl' : 'ltr'} title={translation && story.title}
                  className="line-clamp-2 leading-snug font-medium hover:underline"
                >
                  {translation ? isolateLatin(translation.title) : filing ? translateFiling(story.title, lang) : story.title}
                </a>
                <p className="mt-0.5 flex gap-x-3 text-sm text-muted">
                  <Ltr>{story.publisher}</Ltr>
                  <time dateTime={story.publishedAt} dir={dirOf(lang)}>{formatDay(story.publishedAt, lang)}</time>
                  {untranslated && <bdi className="text-faint">{t.newsUntranslated[untranslated]}</bdi>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {news?.failed && lang === 'he' && !translating && <p className="mt-4 text-sm whitespace-pre-line text-warn">{t.newsTranslateFailed} {translateNote(news.failed, lang)}</p>}
      {news?.stories.some((story) => translations[story.id]) && <p className="mt-4 text-xs text-muted">{t.companyNews.translated}</p>}
    </section>
  );
}
