'use client';

import type { JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { SetupEvent } from '@/src/technical/setups';
import { formatTick } from './time';

/** What stands out in a chart: the main thing first, and the facts behind it. inline: as running text, for the chart page. */
export function SetupStory({ events, complete, inline = false }: { events: SetupEvent[]; complete: boolean; inline?: boolean }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.shell.interesting;
  const [first, ...others] = events;
  const why = t.why(first, (at) => formatTick(at, 'day', '1d', lang));
  const rest = [...(why ? [why] : []), ...others.map((event) => t.event(event, complete))];
  return (
    <>
      <span className={inline ? 'font-medium' : 'block'}>{t.event(first, complete)}</span>
      {rest.map((text) => <span key={text} className={inline ? 'text-muted' : 'mt-1 block text-sm text-muted'}>{inline && ' '}{text}</span>)}
    </>
  );
}
