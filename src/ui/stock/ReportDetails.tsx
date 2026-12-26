import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import { isolateLatin } from '@/src/i18n/bidi';
import { formatDate } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { REPORT_SECTIONS, type AgainstExpectations, type Report } from '@/src/review/types';
import { Prose } from '@/src/ui/ai/reading';

const AS_EXPECTED = 0.005; // a smaller difference is no surprise
const LINK = 'underline decoration-rule underline-offset-4 hover:text-text';

function Expectations({ against: { revenue, eps, next } }: { against: AgainstExpectations }): JSX.Element {
  const t = useMessages().review;
  const rows = [
    revenue && { name: t.revenue, unit: 'currency' as const, ...revenue },
    eps && { name: t.eps, unit: 'perShare' as const, ...eps },
  ].filter((row) => row !== null);
  return (
    <div className="mt-3 max-w-[65ch]">
      <ul className="space-y-1">
        {rows.map(({ name, unit, actual, expected }) => {
          const difference = expected === 0 ? actual : (actual - expected) / Math.abs(expected);
          const verdict = Math.abs(difference) < AS_EXPECTED ? 'same' : difference > 0 ? 'above' : 'below';
          return (
            <li key={name}>
              {name}: <Ltr className="font-medium">{formatValue(actual, unit, 'USD')}</Ltr>, {t.expected} <Ltr>{formatValue(expected, unit, 'USD')}</Ltr>
              {' '}<span className={verdict === 'above' ? 'text-pos' : verdict === 'below' ? 'text-neg' : 'text-muted'}>({t.verdict[verdict]})</span>
            </li>
          );
        })}
      </ul>
      {next?.revenue != null && <p className="mt-1 text-sm text-muted">{t.nextQuarter} <Ltr>{formatValue(next.revenue, 'currency', 'USD')}</Ltr></p>}
    </div>
  );
}

/** The latest results in a few sentences, from what the company itself published. */
export function LatestReport({ report, expectations }: { report: Report; expectations: AgainstExpectations | null }): JSX.Element {
  const t = useMessages().review;
  const lang = useLang();
  return (
    <div className="mt-8">
      <h3 className="text-lg font-medium">{t.latestReport}</h3>
      {expectations && (expectations.revenue || expectations.eps) && <Expectations against={expectations} />}
      <Prose className="mt-3 max-w-[65ch]">{report.whatHappened}</Prose>
      <p className="mt-2 text-sm text-muted">
        <a href={report.release.url} target="_blank" rel="noopener noreferrer" className={LINK}>{t.release(formatDate(report.release.at, lang))}</a>
        {report.withCall && ` ${t.withCall}`}
      </p>
    </div>
  );
}

/** What stands behind the short summary, folded until the reader wants it. Null when there is nothing more. */
export function MoreDetails({ report: { sections, keyFigures } }: { report: Report }): JSX.Element | null {
  const t = useMessages().review;
  const lang = useLang();
  const show = (text: string) => (lang === 'he' ? isolateLatin(text) : text);
  const parts = REPORT_SECTIONS.filter((id) => sections[id]);
  if (parts.length === 0 && keyFigures.length === 0) return null;
  return (
    <details className="mt-8 border-y border-line py-2 open:pb-8">
      <summary className="cursor-pointer py-2 text-lg font-medium hover:text-soft">{t.more}</summary>
      {keyFigures.length > 0 && (
        <section aria-labelledby="key-figures" className="mt-4">
          <h3 id="key-figures" className="text-sm text-muted">{t.keyFigures}</h3>
          <dl className="mt-4 grid gap-x-16 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {keyFigures.map(({ name, value, before, meaning }) => (
              <div key={name}>
                <dt className="text-muted">{show(name)}</dt>
                <dd>
                  <p className="text-xl font-semibold">{show(value)}</p>
                  {before && <p className="text-sm text-muted">{t.before} {show(before)}</p>}
                  <Prose className="mt-1 text-sm text-muted">{meaning}</Prose>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {parts.length > 0 && (
        <section aria-labelledby="company-analysis" className="mt-8">
          <h3 id="company-analysis" className="text-sm text-muted">{t.analysis}</h3>
          <dl className="mt-4 grid gap-x-16 gap-y-7 md:grid-cols-2">
            {parts.map((id) => (
              <div key={id}>
                <dt className="text-lg font-medium">{t.parts[id]}</dt>
                <dd className="mt-1 max-w-[65ch] text-muted"><Prose>{sections[id]!}</Prose></dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </details>
  );
}
