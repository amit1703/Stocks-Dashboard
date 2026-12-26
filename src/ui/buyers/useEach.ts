import { useCallback, useEffect, useState } from 'react';

const AT_ONCE = 3;

/** What failed, and whether it is because SEC_CONTACT is missing. */
export interface Failed { failed: true; noContact: boolean }
export const isFailed = (value: unknown): value is Failed => Boolean(value && typeof value === 'object' && 'failed' in value);

async function load<T>(url: string): Promise<T | Failed> {
  try {
    const response = await fetch(url);
    if (response.ok) return await response.json();
    const body = await response.json().catch(() => null);
    return { failed: true, noContact: body?.error === 'sec_contact_missing' };
  } catch {
    return { failed: true, noContact: false };
  }
}

/** Loads one address for each key, a few at a time, and shows each answer as it comes. retry asks again for what failed. */
export function useEach<T>(keys: string[], urlOf: (key: string) => string): { answers: Record<string, T | Failed>; done: number; retry: () => void } {
  const [answers, setAnswers] = useState<Record<string, T | Failed>>({});
  const [round, setRound] = useState(0);
  const list = keys.join();

  useEffect(() => {
    let current = true;
    const waiting = list ? list.split(',') : [];
    const work = async () => {
      for (let key = waiting.shift(); key && current; key = waiting.shift()) {
        const [name, answer] = [key, await load<T>(urlOf(key))];
        if (current) setAnswers((before) => ({ ...before, [name]: answer }));
      }
    };
    // What was already loaded is kept on the server, so a second round is quick.
    void Promise.all(Array.from({ length: AT_ONCE }, work));
    return () => { current = false; };
  }, [list, urlOf, round]);

  const retry = useCallback(() => {
    setAnswers((before) => Object.fromEntries(Object.entries(before).filter(([, answer]) => !isFailed(answer))));
    setRound((before) => before + 1);
  }, []);
  return { answers, done: keys.filter((key) => key in answers).length, retry };
}
