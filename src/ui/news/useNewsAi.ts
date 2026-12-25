import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '@/src/i18n/lang';
import type { NewsAi } from '@/src/news/types';
import { fetchNewsAi } from './newsApi';

const MAX_REQUESTS = 10;
const ATTEMPTS = 2; // after these the server says that a headline stays in English

/**
 * Summaries and translations. They follow the news, which never waits for them. broken: the dashboard itself did not
 * answer. translateShown is there once the headlines at the top are done, and asks for others that came on the screen.
 */
export function useNewsAi(lang: Lang, newsLoading: boolean): { ai: NewsAi | null; summarizing: boolean; translating: boolean; broken: boolean; retry: () => void; translateShown?: (ids: string[]) => void } {
  const [state, setState] = useState<{ lang: Lang; ai: NewsAi } | null>(null);
  const [summarizing, setSummarizing] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [broken, setBroken] = useState(false);
  const [retries, setRetries] = useState(0);
  const [settled, setSettled] = useState(false);
  const asked = useRef(new Set<string>());
  const retry = useCallback(() => setRetries((count) => count + 1), []);

  // The parts answer in any order, so an answer never takes back a headline that is already translated.
  const merge = useCallback((ai: NewsAi) => setState((last) => (
    { lang, ai: last?.lang === lang ? { ...ai, translations: { ...last.ai.translations, ...ai.translations } } : ai })), [lang]);

  const translateShown = useCallback(async (ids: string[]) => {
    let left = ids.filter((id) => !asked.current.has(id));
    left.forEach((id) => asked.current.add(id));
    try {
      for (let i = 0; i < ATTEMPTS && left.length > 0; i++) {
        const ai = await fetchNewsAi(lang, 'headlines', false, left);
        merge(ai);
        if (ai.failed?.headlines) return;
        left = left.filter((id) => !ai.translations[id] && !ai.english?.includes(id));
      }
    } catch { setBroken(true); }
  }, [lang, merge]);

  useEffect(() => {
    let current = true;
    asked.current = new Set();
    setSettled(false);
    const show = (ai: NewsAi) => { if (current) merge(ai); };
    const again = retries > 0; // the reader asked for it, so the server does not wait after a failure
    async function summarize() {
      setSummarizing(true);
      try { show(await fetchNewsAi(lang, 'summary', again)); } finally { if (current) setSummarizing(false); }
    }
    async function translate(more: boolean) {
      setTranslating(more);
      try {
        for (let i = 0; i < MAX_REQUESTS && more && current; i++) {
          const ai = await fetchNewsAi(lang, 'headlines', again && i === 0);
          show(ai); // each batch shows as soon as it is ready
          more = ai.more;
        }
      } finally { if (current) { setTranslating(false); setSettled(true); } }
    }
    async function run() {
      setBroken(false);
      const stored = await fetchNewsAi(lang);
      show(stored);
      if (newsLoading || !stored.enabled || !current) return;
      const results = await Promise.allSettled([summarize(), translate(stored.more || (again && Boolean(stored.failed?.headlines)))]);
      if (results.some(({ status }) => status === 'rejected')) throw new Error('A part of the summaries did not arrive');
    }
    run().catch(() => { if (current) setBroken(true); }); // the news itself stays as it is
    return () => { current = false; };
  }, [lang, newsLoading, retries, merge]);

  const ai = state?.lang === lang ? state.ai : null;
  const canAsk = settled && lang === 'he' && ai?.enabled && !ai.failed?.headlines && !broken;
  return { ai, summarizing, translating, broken, retry, ...(canAsk && { translateShown }) };
}
