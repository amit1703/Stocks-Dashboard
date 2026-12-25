'use client';

import { useSearchParams } from 'next/navigation';
import { viewFromQuery, type Range, type View } from '@/src/ui/shell/paths';
import { useStored } from '@/src/ui/technical/useStored';

interface Choice { view: View; range: Range; }

/** A value that is not offered falls back to the default. */
function parse(stored: unknown): Choice {
  const { view, range } = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<Record<keyof Choice, unknown>>;
  const known = viewFromQuery({ view: String(view), range: String(range) });
  return { view: known.view ?? 'quarterly', range: known.range ?? 20 };
}

/**
 * Quarterly or annual, and how many years. The address wins, so that a link opens what it was made for; without it the
 * last choice made in this browser holds, for every stock. A new choice clears the address, which would win again on a refresh.
 */
export function useViewChoice(quarterlyAvailable: boolean): Choice & { setView: (view: View) => void; setRange: (range: Range) => void } {
  const params = useSearchParams();
  const asked = viewFromQuery({ view: params.get('view') ?? undefined, range: params.get('range') ?? undefined });
  const [stored, store] = useStored('stock.view', parse);
  const kept = stored ?? parse(undefined);
  const view = quarterlyAvailable ? asked.view ?? kept.view : 'annual';
  const range = asked.range ?? kept.range;

  function choose(next: Choice) {
    if (asked.view || asked.range) {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      url.searchParams.delete('range');
      window.history.replaceState(null, '', url);
    }
    store(next);
  }
  return {
    view, range,
    setView: (next) => choose({ view: next, range }),
    // Of a company with years only, the annual view is not a choice, so it is not kept.
    setRange: (next) => choose({ view: quarterlyAvailable ? view : kept.view, range: next }),
  };
}
