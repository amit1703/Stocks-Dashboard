'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';

import type { Range, View } from './paths';

export type { Range, View };

const VIEWS: View[] = ['quarterly', 'annual'];
const RANGES: Range[] = [20, 12, 4];

interface Option<T> { value: T; label: string; disabled?: boolean; }

export function Segmented<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: Option<T>[]; value: T; onChange: (value: T) => void;
}) {
  return (
    // Words in a row, and the chosen one is the bright one: no frame, so that a row of choices is as quiet as a line of text.
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-x-5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className="cursor-pointer py-2 text-sm text-muted hover:text-text disabled:cursor-default disabled:opacity-50 aria-pressed:font-semibold aria-pressed:text-text"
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
    <div className="flex flex-wrap items-center gap-x-6">
      <Segmented label={t.period} options={views} value={view} onChange={onViewChange} />
      {/* A thin line keeps the two choices apart, now that neither has a frame. */}
      <span className="border-s border-line ps-6"><Segmented label={t.range} options={ranges} value={range} onChange={onRangeChange} /></span>
    </div>
  );
}
