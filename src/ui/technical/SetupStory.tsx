'use client';

import type { JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { SetupEvent } from '@/src/technical/setups';
import { formatDays } from './time';

/**
 * What stands out in a chart: the main thing first, and the facts behind it. inline: as running text, for the chart page.
 * In a list, what is behind a strong rise is left to the heading of its group, because it is the same for every stock.
 */
export function SetupStory({ events, complete, inline = false }: { events: SetupEvent[]; complete: boolean; inline?: boolean }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.shell.interesting;
  const [first, ...others] = events;
  const why = first.kind === 'momentum' && !inline ? null : t.why(first, (...times) => formatDays(times, lang));
  const rest = [...(why ? [why] : []), ...others.map((event) => t.event(event, complete))];
  return (
    <>
      <span className={inline ? 'font-medium' : 'block'}>{t.event(first, complete)}</span>
      {rest.map((text) => <span key={text} className={inline ? 'text-muted' : 'mt-1 block text-sm text-muted'}>{inline && ' '}{text}</span>)}
    </>
  );
}
