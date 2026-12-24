'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';

export type View = 'quarterly' | 'annual';
export type Range = 20 | 12 | 4;

const VIEWS: View[] = ['quarterly', 'annual'];
const RANGES: Range[] = [20, 12, 4];

interface Option<T> { value: T; label: string; disabled?: boolean; }

function Segmented<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: Option<T>[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-sm border border-panel-border p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className="cursor-pointer rounded-sm px-3 py-1 text-sm text-muted hover:text-text disabled:cursor-default disabled:opacity-50 aria-pressed:bg-accent/20 aria-pressed:text-text"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ViewControls({ view, range, quarterlyAvailable, onViewChange, onRangeChange }: {
  view: View;
  range: Range;
  quarterlyAvailable: boolean;
  onViewChange: (view: View) => void;
  onRangeChange: (range: Range) => void;
}): JSX.Element {
  const t = useMessages();
  const views = VIEWS.map((value) => ({ value, label: t.views[value], disabled: value === 'quarterly' && !quarterlyAvailable }));
  const ranges = RANGES.map((value) => ({ value, label: t.ranges[value] }));
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented label={t.period} options={views} value={view} onChange={onViewChange} />
      <Segmented label={t.range} options={ranges} value={range} onChange={onRangeChange} />
    </div>
  );
}
