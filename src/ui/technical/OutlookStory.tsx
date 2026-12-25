'use client';

import type { JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { clearShapeOf, outlookOf, type ShortTerm, type YearPlace } from '@/src/technical/outlook';
import type { Readout, TechnicalPageData, TrendState } from '@/src/technical/types';
import { formatBarDate } from './time';

const TREND_COLOR: Record<TrendState, string> = { up: 'text-pos', down: 'text-neg', sideways: 'text-warn' };
const SHORT_TERM_COLOR: Record<ShortTerm, string> = { strong: 'text-pos', weakening: 'text-warn', recovering: 'text-warn', weak: 'text-neg' };
const PLACE_COLOR: Record<YearPlace, string> = { nearHigh: 'text-pos', upper: '', middle: '', lower: '', nearLow: 'text-neg' };

type Place = Readout['high52w'];
const nextOf = (level: Place | null, extreme: Place) => ({ ...(level ?? extreme), isYearExtreme: level === null || level.price === extreme.price });

/** A stock in which nothing stands out: its state in four words, and the two prices that would change the picture. */
export function OutlookStory({ page }: { page: TechnicalPageData }): JSX.Element {
  const t = useMessages().technical.chart.outlook;
  const lang = useLang();
  const { readout, currency } = page;
  const shape = clearShapeOf(page);
  const { trend, shortTerm, volume, place } = outlookOf(readout);
  const states = [
    trend && { label: t.trend[trend.horizon], word: t.trends[trend.state], color: TREND_COLOR[trend.state] },
    shortTerm && { label: t.shortTerm, word: t.shortTerms[shortTerm], color: SHORT_TERM_COLOR[shortTerm] },
    // High volume is neither good nor bad, so it has no colour of either.
    volume && { label: t.volume, word: t.volumes[volume], color: volume === 'high' ? 'text-warn' : '' },
    { label: t.place, word: t.places[place], color: PLACE_COLOR[place] },
  ].filter((state) => state !== null);
  return (
    <>
      <h2 className="sr-only">{t.title}</h2>
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        {states.map(({ label, word, color }) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className={`text-lg leading-snug font-semibold ${color}`}>{word}</dd>
          </div>
        ))}
      </dl>
      {shape && (
        <p className="mt-1 text-sm font-medium">
          {shape.kind === 'trendLine'
            ? t.trendLine(shape.line, formatBarDate(shape.line.from.t, '1d', lang), currency)
            : t.channel(shape.channel, formatBarDate(shape.channel.from.t, '1d', lang), currency)}
        </p>
      )}
      <p className="mt-1 text-sm">{t.next(nextOf(readout.nearestResistance, readout.high52w), nextOf(readout.nearestSupport, readout.low52w), currency)}</p>
    </>
  );
}
