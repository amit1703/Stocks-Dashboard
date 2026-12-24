export type Lang = 'en' | 'he';

export const LANG_COOKIE = 'lang';

/** English is the default. */
export const parseLang = (value: string | undefined): Lang => (value === 'he' ? 'he' : 'en');

export const dirOf = (lang: Lang): 'ltr' | 'rtl' => (lang === 'he' ? 'rtl' : 'ltr');
