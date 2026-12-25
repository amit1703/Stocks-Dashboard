import { useEffect, useState } from 'react';
import type { SetupGroup } from '@/src/technical/setups';
import { fetchInterestingCharts } from '@/src/ui/technical/technicalApi';
import { useTechSettings } from '@/src/ui/technical/useTechSettings';

/**
 * What stands out now in the charts of the watchlist, by ticker. It reads stored prices alone, so it waits until those
 * of the list are up to date. Without an answer there is nothing to say, and the list itself is not affected.
 */
export function useOwnSetups(ready: boolean): Record<string, SetupGroup> {
  const [settings] = useTechSettings();
  const [groups, setGroups] = useState<Record<string, SetupGroup>>({});
  const strength = settings?.pivotStrength;

  useEffect(() => {
    if (!strength || !ready) return;
    let active = true;
    fetchInterestingCharts(strength, { storedOnly: true }).then(({ stocks }) => {
      if (active) setGroups(Object.fromEntries(stocks.filter(({ own }) => own).map(({ ticker, group }) => [ticker, group])));
    }).catch(() => {});
    return () => { active = false; };
  }, [strength, ready]);

  return groups;
}
