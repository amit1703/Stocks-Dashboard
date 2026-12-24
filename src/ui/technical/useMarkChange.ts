'use client';

import { useState } from 'react';

/** Runs a change to the marks of a stock, one at a time, and reports the change once it is saved. */
export function useMarkChange(onChanged: () => void) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function run(change: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setFailed(false);
    try {
      await change();
      onChanged();
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, failed, run };
}
