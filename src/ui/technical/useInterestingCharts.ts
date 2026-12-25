'use client';

import { useEffect, useState } from 'react';
import type { InterestingCharts } from '@/src/technical/interesting';
import { fetchInterestingCharts } from './technicalApi';
import { useTechSettings } from './useTechSettings';

const ASK_AGAIN = 2500;   // milliseconds, while prices are on their way

/**
 * The stocks of the watchlist and the large stocks whose chart shows something now. It asks again while prices or reports are on their way, so `found`
 * grows. failed: an answer did not come; what was found before stays.
 */
export function useInterestingCharts(): { found: InterestingCharts | null; failed: boolean } {
  const [settings] = useTechSettings();
  const [found, setFound] = useState<InterestingCharts | null>(null);
  const [failed, setFailed] = useState(false);
  const strength = settings?.pivotStrength;

  useEffect(() => {
    if (!strength) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = () => fetchInterestingCharts(strength).then(
      (result) => {
        if (!active) return;
        setFound(result);
        if (result.waiting > 0 || result.strongWaiting) timer = setTimeout(ask, ASK_AGAIN);
      },
      () => { if (active) setFailed(true); },
    );
    void ask();
    return () => { active = false; clearTimeout(timer); };
  }, [strength]);

  return { found, failed };
}
