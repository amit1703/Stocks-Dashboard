import { useEffect, useState } from 'react';
import type { Lang } from '@/src/i18n/lang';
import type { NewsAi } from '@/src/news/types';
import { fetchNewsAi } from './newsApi';

const MAX_REQUESTS = 10;

/** Summaries and translations. They follow the news, which never waits for them. */
export function useNewsAi(lang: Lang, newsLoading: boolean): { ai: NewsAi | null; writing: boolean } {
  const [state, setState] = useState<{ lang: Lang; ai: NewsAi } | null>(null);
  const [writing, setWriting] = useState(true);

  useEffect(() => {
    let current = true;
    const show = (ai: NewsAi) => { if (current) setState({ lang, ai }); };
    async function run() {
      if (newsLoading) return show(await fetchNewsAi(lang, false));
      setWriting(true);
      for (let i = 0; i < MAX_REQUESTS && current; i++) {
        const ai = await fetchNewsAi(lang, true);
        show(ai);
        if (!ai.more) break;
      }
      if (current) setWriting(false);
    }
    run().catch(() => { if (current) setWriting(false); }); // the news itself stays as it is
    return () => { current = false; };
  }, [lang, newsLoading]);

  return { ai: state?.lang === lang ? state.ai : null, writing };
}
