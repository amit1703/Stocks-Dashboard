import type { Lang } from '@/src/i18n/lang';
import type { Review } from '@/src/review/types';

const TEXTS: Record<Lang, Pick<Review, 'summary' | 'sections' | 'watchFor'>> = {
  en: {
    summary: 'This is sample text, not a reading of this company. A real one says in a sentence or two what is behind the results of the checks.',
    sections: {
      growth: 'Here the AI says how fast revenue grows, and whether growth is speeding up or slowing down.',
      profitability: 'Here it says how much of the revenue is left as profit, and where margins are heading.',
      cash: 'Here it says how much cash the business makes, and what it spends it on.',
      balance: 'Here it compares cash with debt, and says whether the number of shares grows.',
    },
    watchFor: 'Here it names what is worth checking in the next report.',
  },
  he: {
    summary: 'זה טקסט לדוגמה, ולא ניתוח של החברה הזאת. סיכום אמיתי אומר במשפט או שניים מה עומד מאחורי תוצאות הבדיקות.',
    sections: {
      growth: 'כאן כתוב כמה מהר ההכנסות גדלות, והאם הצמיחה מאיצה או מאטה.',
      profitability: 'כאן כתוב כמה מההכנסות נשאר כרווח, ולאן שולי הרווח הולכים.',
      cash: 'כאן כתוב כמה מזומן העסק מייצר, ועל מה הוא מוציא אותו.',
      balance: 'כאן יש השוואה בין המזומן לחוב, וכתוב אם מספר המניות גדל.',
    },
    watchFor: 'כאן כתוב מה כדאי לבדוק בדוח הבא.',
  },
};

export const sampleReview = (period: string, lang: Lang): Review =>
  ({ ...TEXTS[lang], period, lang, model: 'sample', createdAt: '2026-12-24T21:30:00.000Z' });
