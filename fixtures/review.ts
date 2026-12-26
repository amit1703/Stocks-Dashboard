import type { Lang } from '@/src/i18n/lang';
import type { Report, Review, ReviewAnswer } from '@/src/review/types';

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

const REPORTS: Record<Lang, Pick<Report, 'whatHappened' | 'sections' | 'keyFigures'>> = {
  en: {
    whatHappened: 'This is sample text. A real one says in a few sentences what changed in the latest report, above all in the forecasts of the company.',
    sections: {
      outlook: 'Here the AI says what the company expects, and whether it raised or lowered its forecast.',
      business: 'Here it says which products and customers drove the results.',
      management: 'Here it says what the management stressed, and what investors asked about on the call.',
      concerns: 'Here it names weak points that the report itself shows, such as revenue that will not repeat.',
    },
    keyFigures: [
      { name: 'Sample: ARR', value: '$2 billion', before: '$1 billion a quarter earlier', meaning: 'The revenue of one month, times twelve.' },
      { name: 'Sample: contracted power', value: '3 GW', before: null, meaning: 'The electricity that the company has secured for its data centers.' },
    ],
  },
  he: {
    whatHappened: 'זה טקסט לדוגמה. דוח אמיתי אומר בכמה משפטים מה השתנה בדוח האחרון, ובעיקר בתחזיות של החברה.',
    sections: {
      outlook: 'כאן כתוב מה החברה צופה, והאם היא העלתה או הורידה את התחזית.',
      business: 'כאן כתוב אילו מוצרים ולקוחות הניעו את התוצאות.',
      management: 'כאן כתוב מה ההנהלה הדגישה, ומה המשקיעים שאלו בשיחה.',
      concerns: 'כאן יש נקודות חולשה שרואים בדוח עצמו, כמו הכנסות שלא יחזרו.',
    },
    keyFigures: [
      { name: 'לדוגמה: ARR', value: '2 מיליארד דולר', before: 'מיליארד דולר ברבעון הקודם', meaning: 'ההכנסות של חודש אחד, כפול שנים עשר.' },
      { name: 'לדוגמה: הספק חתום', value: "3 ג'יגה-ואט", before: null, meaning: 'החשמל שהחברה הבטיחה למרכזי הנתונים שלה.' },
    ],
  },
};

export const sampleReport = (lang: Lang): Pick<ReviewAnswer, 'report' | 'expectations'> => ({
  report: {
    ...REPORTS[lang], release: { url: 'https://www.sec.gov/', at: '2026-11-19T21:20:00.000Z' }, withCall: true,
    lang, model: 'sample', createdAt: '2026-12-24T21:30:00.000Z',
  },
  expectations: { revenue: { actual: 2.1e9, expected: 2e9 }, eps: { actual: 0.48, expected: 0.5 }, next: { revenue: 2.3e9, eps: 0.55 } },
});
