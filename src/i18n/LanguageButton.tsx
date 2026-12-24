'use client';

import { useRouter } from 'next/navigation';
import type { JSX } from 'react';
import { useLang } from './LanguageProvider';
import { LANG_COOKIE, type Lang } from './lang';

const YEAR_SECONDS = 365 * 24 * 60 * 60;
const NAMES: Record<Lang, string> = { en: 'English', he: 'עברית' };

/** Names the language it switches to, in that language. */
export function LanguageButton({ className }: { className?: string }): JSX.Element {
  const router = useRouter();
  const next: Lang = useLang() === 'he' ? 'en' : 'he';
  return (
    <button
      type="button"
      lang={next}
      className={className}
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
        // Renders the layout again in the new language and keeps what is open on the page.
        router.refresh();
      }}
    >
      {NAMES[next]}
    </button>
  );
}
