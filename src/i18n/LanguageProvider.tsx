'use client';

import { createContext, useContext, type JSX, type ReactNode } from 'react';
import type { Lang } from './lang';
import { MESSAGES, type Messages } from './messages';

const LanguageContext = createContext<Lang>('en');

/** The root layout reads the language from its cookie, so the first paint is already in it. */
export function LanguageProvider({ lang, children }: { lang: Lang; children: ReactNode }): JSX.Element {
  return <LanguageContext.Provider value={lang}>{children}</LanguageContext.Provider>;
}

export const useLang = (): Lang => useContext(LanguageContext);

export const useMessages = (): Messages => MESSAGES[useLang()];
