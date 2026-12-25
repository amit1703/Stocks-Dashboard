import type { JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { NewsPoint } from '@/src/news/types';
import { TITLE } from '@/src/ui/shell/type';

/**
 * What the AI wrote about one category, as the largest words of the screen: the first point is large, and the others
 * follow it in the size of text, in two columns on a wide screen so that no line is too long to read. Every point links to the stories it is based on.
 */
export function NewsSummary({ points, madeAt, writing }: { points?: NewsPoint[]; madeAt?: string; writing: boolean }): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  if (!points && !writing) return null;
  return (
    <section aria-label={t.newsSummary}>
      <h2 className="sr-only">{t.newsSummary}</h2>
      {points ? (
        <>
          <ul className="grid gap-x-16 gap-y-3.5 lg:grid-cols-2">
            {points.map(({ text, links }, i) => (
              <li key={text} className={i === 0 ? `${TITLE} lg:col-span-2 lg:mb-2 lg:text-[34px]` : 'text-[17px] leading-relaxed text-soft'}>
                {lang === 'he' ? isolateLatin(text) : text}
                {links.map(({ url, title, publisher }) => (
                  <a
                    key={url} href={url} title={title} aria-label={`${publisher}: ${title}`} target="_blank" rel="noopener noreferrer"
                    className="ms-2.5 inline-block text-[13px] leading-normal font-normal tracking-normal text-muted underline underline-offset-2 hover:text-text"
                  >
                    <bdi dir="ltr">{publisher}</bdi>
                  </a>
                ))}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-faint">{t.newsSummaryMade(madeAt ?? '')}</p>
        </>
      ) : <p className="text-muted">{t.newsSummaryWorking}</p>}
    </section>
  );
}
