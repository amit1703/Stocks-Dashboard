import type { Text } from '@/src/voices/types';

export interface Fund { id: string; cik: string; name: string; who: Text; }

/**
 * The funds of the screen, in its order. cik is the number of the company that files the 13F, as its name was
 * confirmed on data.sec.gov on December 26, 2026.
 */
export const FUNDS: Fund[] = [
  { id: 'berkshire', cik: '1067983', name: 'Berkshire Hathaway', who: { en: 'The company that Warren Buffett built. It buys few companies and tends to hold them for years.', he: 'החברה שוורן באפט בנה. קונה מעט חברות, ובדרך כלל מחזיקה בהן שנים.' } },
  { id: 'pershing', cik: '2026053', name: 'Pershing Square', who: { en: 'Bill Ackman’s fund. It holds about ten large companies, so each one matters.', he: 'הקרן של ביל אקמן. מחזיקה בערך עשר חברות גדולות, ולכן לכל אחת יש משקל.' } },
  { id: 'duquesne', cik: '1536411', name: 'Duquesne Family Office', who: { en: 'The private money of Stanley Druckenmiller. It changes its holdings quickly.', he: 'הכסף הפרטי של סטנלי דרוקנמילר. מחליף החזקות מהר.' } },
  { id: 'appaloosa', cik: '1656456', name: 'Appaloosa', who: { en: 'David Tepper’s fund. It holds a few dozen companies, many of them in technology.', he: 'הקרן של דיוויד טפר. מחזיקה כמה עשרות חברות, רבות מהן בטכנולוגיה.' } },
  { id: 'baupost', cik: '1061768', name: 'Baupost', who: { en: 'Seth Klarman’s fund. It looks for companies that seem cheap.', he: 'הקרן של סת קלרמן. מחפשת חברות שנראות זולות.' } },
  { id: 'coatue', cik: '1135730', name: 'Coatue', who: { en: 'Philippe Laffont’s fund, which is mostly about technology.', he: 'הקרן של פיליפ לאפונט, שעוסקת בעיקר בטכנולוגיה.' } },
  { id: 'altimeter', cik: '1541617', name: 'Altimeter', who: { en: 'Brad Gerstner’s fund. It makes a few large bets on technology.', he: 'הקרן של בראד גרסטנר. מעט הימורים גדולים על טכנולוגיה.' } },
  { id: 'tiger', cik: '1167483', name: 'Tiger Global', who: { en: 'Chase Coleman’s fund, which is mostly about technology and the internet.', he: 'הקרן של צ׳ייס קולמן, שעוסקת בעיקר בטכנולוגיה ובאינטרנט.' } },
  { id: 'situational', cik: '2045724', name: 'Situational Awareness', who: { en: 'Leopold Aschenbrenner’s young fund. It bets on what AI needs: chips, power and data centers, often through options.', he: 'הקרן הצעירה של לאופולד אשנברנר. מהמרת על מה שה-AI צריך: שבבים, חשמל ומרכזי נתונים, לא פעם דרך אופציות.' } },
];
