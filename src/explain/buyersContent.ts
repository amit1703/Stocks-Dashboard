import english from '@/content/buyers.json';
import hebrew from '@/content/he/buyers.json';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';

interface Part { heading: string; body: string }
/** The full explanation of the buyers and sellers. The rules in it are those of src/buyers/, so change them together. */
export interface BuyersContent { title: string; what: string; insiders: Part[]; funds: Part[]; }

export function loadBuyersContent(lang: Lang): BuyersContent {
  if (lang === 'en') return english;
  const isolated = (parts: Part[]) => parts.map(({ heading, body }) => ({ heading, body: isolateLatin(body) }));
  return { title: hebrew.title, what: hebrew.what, insiders: isolated(hebrew.insiders), funds: isolated(hebrew.funds) };
}
