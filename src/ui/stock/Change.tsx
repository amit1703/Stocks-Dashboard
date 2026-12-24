import type { JSX } from 'react';
import { formatChange } from '@/src/contract/format';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';

const POINTS = ' pp';

/** A change with its sign: +20.4%, or +2.2 pp for a figure that is a percentage itself. */
export function Change({ change, changeUnit }: { change: number | null; changeUnit: 'pct' | 'pp' }): JSX.Element {
  const t = useMessages();
  const text = formatChange(change, changeUnit);
  if (!text.endsWith(POINTS)) return <Ltr>{text}</Ltr>;
  return <><Ltr>{text.slice(0, -POINTS.length)}</Ltr> {t.points}</>;
}
