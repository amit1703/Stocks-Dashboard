import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { formatChange } from '@/src/contract/format';
import type { MarketMood as Mood } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';

// Neither may be collected by a program: CNN's terms forbid it, and AAII's site refuses it. So these are links without numbers.
const ELSEWHERE = [
  { id: 'fearGreed', url: 'https://edition.cnn.com/markets/fear-and-greed' },
  { id: 'aaii', url: 'https://www.aaii.com/sentimentsurvey' },
] as const;

function Figure({ name, value, tone = '', note }: { name: string; value: string; tone?: string; note: ReactNode }): JSX.Element {
  return (
    <div>
      <dt className="text-[13px] text-muted"><bdi>{name}</bdi></dt>
      <dd className="mt-0.5">
        <Ltr className={`text-[17px] font-semibold ${tone}`}>{value}</Ltr>
        <span className="block text-[13px] text-faint">{note}</span>
      </dd>
    </div>
  );
}

/** The whole market in one quiet row: the indexes, and how afraid investors are. Each figure has its day. */
export function MarketMood({ updatedAt }: { updatedAt?: string | null }): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  const [mood, setMood] = useState<Mood | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/market/mood')
      .then((response) => (response.ok ? response.json() : null), () => null)
      .then((answer: Mood | null) => { if (active && answer) setMood(answer); });
    return () => { active = false; };
  }, [updatedAt]); // again with every refresh of the news

  if (!mood || (mood.indexes.length === 0 && !mood.vix)) return null;
  const { indexes, vix } = mood;
  return (
    <section aria-label={t.mood.title} className="mt-8 border-t border-line pt-5">
      <dl className="flex flex-wrap gap-x-10 gap-y-4">
        {indexes.map(({ id, change, asOf }) => (
          <Figure
            key={id} name={t.marketIndexes[id]} value={formatChange(change, 'pct')} note={formatDay(asOf, lang)}
            tone={!change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg'}
          />
        ))}
        {vix && <Figure name={t.mood.vix} value={vix.value.toFixed(1)} note={`${t.mood.vixAgainstYear(vix.yearShare)} · ${formatDay(vix.asOf, lang)}`} />}
      </dl>
      {vix && <p className="mt-4 text-[13px] text-faint">{t.mood.vixMeaning}</p>}
      {/* Apart from the VIX and said to be elsewhere, so that its number is not read as one of these. */}
      <p className="mt-1.5 text-[13px] text-faint">
        {t.mood.elsewhere}{' '}
        {ELSEWHERE.map(({ id, url }, i) => (
          <span key={id}>
            {i > 0 && ' · '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-text">{t.mood[id]}<span aria-hidden="true"> {lang === 'he' ? '↖' : '↗'}</span></a>
          </span>
        ))}
      </p>
    </section>
  );
}
