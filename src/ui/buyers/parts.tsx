import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { withTerms } from '@/src/ui/explain/withTerms';
import { LABEL } from '@/src/ui/shell/type';
import type { Failed } from './useEach';

export const percent = (part: number): string => `${(part * 100).toFixed(part < 0.0995 ? 1 : 0)}%`;

export function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }): JSX.Element {
  return (
    <section aria-labelledby={id} className="mt-10 md:mt-14">
      <h2 id={id} className={LABEL}>{title}</h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      {children}
    </section>
  );
}

/** The ticker with the name of the company under it. */
export const StockName = ({ ticker, name }: { ticker: string; name: string }): JSX.Element => (
  <span className="block min-w-0">
    <Ltr className="block text-[21px] leading-tight font-medium rtl:text-right">{ticker}</Ltr>
    {name !== ticker && <Ltr className="mt-0.5 block truncate text-[13px] text-muted rtl:text-right">{name}</Ltr>}
  </span>
);

/** What could not be loaded, and a button that tries again. */
export function Problem({ text, failures, retry }: { text: string; failures: Failed[]; retry: () => void }): JSX.Element {
  const t = useMessages().buyers;
  return (
    <p role="alert" className="mt-6 text-sm whitespace-pre-line text-warn">
      {failures.some(({ noContact }) => noContact) ? t.noContact : text}{' '}
      <button type="button" onClick={retry} className="cursor-pointer text-muted underline underline-offset-2 hover:text-text">{t.tryAgain}</button>
    </p>
  );
}

/** Four lines on what the part can and cannot say, with a link to the whole explanation. */
export function HowToRead({ about }: { about: 'insiders' | 'funds' }): JSX.Element {
  const lang = useLang();
  const t = useMessages().buyers;
  return (
    <Section id="buyers-read" title={t.read.title}>
      <ul className="mt-4 grid gap-x-16 gap-y-4 md:grid-cols-2">
        {t.read[about].map((line) => <li key={line} className="max-w-[58ch] border-t border-line pt-3 leading-relaxed">{withTerms(line, lang)}</li>)}
      </ul>
      <Link href={`/buyers/learn#${about}`} className="mt-5 inline-block py-1 text-sm text-muted underline underline-offset-4 hover:text-text">{t.more}</Link>
    </Section>
  );
}
