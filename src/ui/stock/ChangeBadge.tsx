'use client';

import type { JSX } from 'react';
import { formatChange } from '@/src/contract/format';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Change } from './Change';

const STYLES = {
  up: { arrow: '▲', className: 'text-pos' },
  down: { arrow: '▼', className: 'text-neg' },
  none: { arrow: null, className: 'text-muted' },
} as const;

export function ChangeBadge(
  { label, change, changeUnit }: { label: 'QoQ' | 'YoY'; change: number | null; changeUnit: 'pct' | 'pp' },
): JSX.Element {
  const t = useMessages();
  const text = formatChange(change, changeUnit);
  // formatChange leaves the sign off a change that rounds to zero; that has no direction either.
  const direction = text.startsWith('+') ? 'up' : text.startsWith('-') ? 'down' : 'none';
  const { arrow, className } = STYLES[direction];
  return (
    <span data-testid={`change-${label}`} data-direction={direction} className="inline-flex gap-1 whitespace-nowrap text-xs">
      <span className="text-muted">{label === 'QoQ' ? t.changes.qoq : t.changes.yoy}</span>
      <span className={className}>
        {arrow && <span aria-hidden="true">{arrow} </span>}
        <Change change={change} changeUnit={changeUnit} />
      </span>
    </span>
  );
}
