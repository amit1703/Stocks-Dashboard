import { useEffect, useState } from 'react';
import type { Lang } from '@/src/i18n/lang';
import type { NewsAi } from '@/src/news/types';
import { fetchNewsAi } from './newsApi';

const MAX_REQUESTS = 10;

/** Summaries and translations. They follow the news, which never waits for them. */
export function useNewsAi(lang: Lang, newsLoading: boolean): { ai: NewsAi | null; summarizing: boolean; translating: boolean } {
  const [state, setState] = useState<{ lang: Lang; ai: NewsAi } | null>(null);
  const [summarizing, setSummarizing] = useState(true);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    let current = true;
    // The two parts answer in any order, so an answer never takes back a headline that is already translated.
    const show = (ai: NewsAi) => {
      if (current) setState((last) => ({ lang, ai: last?.lang === lang ? { ...ai, translations: { ...last.ai.translations, ...ai.translations } } : ai }));
    };
    async function summarize() {
      setSummarizing(true);
      try { show(await fetchNewsAi(lang, 'summary')); } finally { if (current) setSummarizing(false); }
    }
    async function translate(more: boolean) {
      setTranslating(more);
      try {
        for (let i = 0; i < MAX_REQUESTS && more && current; i++) {
          const ai = await fetchNewsAi(lang, 'headlines');
          show(ai); // each batch shows as soon as it is ready
          more = ai.more;
        }
      } finally { if (current) setTranslating(false); }
    }
    async function run() {
      const stored = await fetchNewsAi(lang);
      show(stored);
      if (!newsLoading && stored.enabled && current) await Promise.allSettled([summarize(), translate(stored.more)]);
    }
    run().catch(() => {}); // the news itself stays as it is
    return () => { current = false; };
  }, [lang, newsLoading]);

  return { ai: state?.lang === lang ? state.ai : null, summarizing, translating };
}
