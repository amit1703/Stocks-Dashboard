import type { JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { NewsPoint } from '@/src/news/types';

/** What the AI wrote about one category. Every point links to the stories it is based on. heading: its level on the page. */
export function NewsSummary({ heading: Heading, points, madeAt, writing }: { heading: 'h2' | 'h3'; points?: NewsPoint[]; madeAt?: string; writing: boolean }): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  if (!points && !writing) return null;
  return (
    <section aria-label={t.newsSummary} className="mt-6 rounded-3xl bg-panel p-5 sm:p-6">
      <Heading className="font-medium">{t.newsSummary}</Heading>
      {points ? (
        <>
          <ul className="mt-2 list-disc space-y-2 ps-5">
            {points.map(({ text, links }) => (
              <li key={text}>
                {lang === 'he' ? isolateLatin(text) : text}
                {links.map(({ url, title, publisher }) => (
                  <a
                    key={url} href={url} title={title} aria-label={`${publisher}: ${title}`} target="_blank" rel="noopener noreferrer"
                    className="ms-2 inline-block text-sm text-muted underline hover:text-text"
                  >
                    <bdi dir="ltr">{publisher}</bdi>
                  </a>
                ))}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">{t.newsSummaryMade(madeAt ?? '')}</p>
        </>
      ) : <p className="mt-2 text-muted">{t.newsSummaryWorking}</p>}
    </section>
  );
}
