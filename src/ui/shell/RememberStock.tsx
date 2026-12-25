'use client';

import { useEffect } from 'react';
import { LAST_STOCK_COOKIE } from './lastStock';

const YEAR_SECONDS = 365 * 24 * 60 * 60;

/** Stands on the page of a stock that loaded, so that a ticker that does not exist is never remembered. */
export function RememberStock({ ticker }: { ticker: string }): null {
  useEffect(() => {
    document.cookie = `${LAST_STOCK_COOKIE}=${encodeURIComponent(ticker)}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
  }, [ticker]);
  return null;
}
