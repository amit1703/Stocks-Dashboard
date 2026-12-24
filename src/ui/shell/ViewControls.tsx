'use client';

import type { JSX } from 'react';

export type View = 'quarterly' | 'annual';
export type Range = 20 | 12 | 4;

const VIEWS: Option<View>[] = [{ value: 'quarterly', label: 'Quarterly' }, { value: 'annual', label: 'Annual' }];
const RANGES: Option<Range>[] = [{ value: 20, label: '5Y' }, { value: 12, label: '3Y' }, { value: 4, label: '1Y' }];

interface Option<T> { value: T; label: string; disabled?: boolean; }

function Segmented<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: Option<T>[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-panel-border bg-panel p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className="cursor-pointer rounded-md px-3 py-1.5 text-sm text-muted hover:text-text disabled:cursor-default disabled:opacity-50 aria-pressed:bg-accent/20 aria-pressed:text-text"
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
  const views = VIEWS.map((option) => ({ ...option, disabled: option.value === 'quarterly' && !quarterlyAvailable }));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Segmented label="Period" options={views} value={view} onChange={onViewChange} />
      <Segmented label="Range" options={RANGES} value={range} onChange={onRangeChange} />
    </div>
  );
}
