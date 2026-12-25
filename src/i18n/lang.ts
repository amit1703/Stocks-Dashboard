export type Lang = 'en' | 'he';

export const LANG_COOKIE = 'lang';

/** English is the default. */
export const parseLang = (value: string | undefined): Lang => (value === 'he' ? 'he' : 'en');

export const dirOf = (lang: Lang): 'ltr' | 'rtl' => (lang === 'he' ? 'rtl' : 'ltr');

/** Whether a text of the model is in the language it was asked for. Hebrew has Latin names in it, so one Hebrew letter is enough. */
export const isIn = (text: string, lang: Lang): boolean => lang === 'en' || /[א-ת]/.test(text);
