import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '@/src/i18n/lang';
import type { NewsAi } from '@/src/news/types';
import { fetchNewsAi } from './newsApi';

const MAX_REQUESTS = 10;

/** Summaries and translations. They follow the news, which never waits for them. broken: the dashboard itself did not answer. */
export function useNewsAi(lang: Lang, newsLoading: boolean): { ai: NewsAi | null; summarizing: boolean; translating: boolean; broken: boolean; retry: () => void } {
  const [state, setState] = useState<{ lang: Lang; ai: NewsAi } | null>(null);
  const [summarizing, setSummarizing] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [broken, setBroken] = useState(false);
  const [retries, setRetries] = useState(0);
  const retry = useCallback(() => setRetries((count) => count + 1), []);

  useEffect(() => {
    let current = true;
    // The two parts answer in any order, so an answer never takes back a headline that is already translated.
    const show = (ai: NewsAi) => {
      if (current) setState((last) => ({ lang, ai: last?.lang === lang ? { ...ai, translations: { ...last.ai.translations, ...ai.translations } } : ai }));
    };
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
      } finally { if (current) setTranslating(false); }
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
  }, [lang, newsLoading, retries]);

  return { ai: state?.lang === lang ? state.ai : null, summarizing, translating, broken, retry };
}
