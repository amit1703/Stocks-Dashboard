import { isolate, isolateLatin } from './bidi';
import type { Lang } from './lang';

// The labels that src/news/filings.ts gives to filings. filings.test.ts checks that none is missing.
const LABELS: Record<string, string> = {
  'Quarterly report': 'דוח רבעוני',
  'Annual report': 'דוח שנתי',
  'Company report': 'דיווח של החברה',
  'An investor reported a large stake': 'משקיע דיווח על החזקה גדולה',
  'Bankruptcy': 'פשיטת רגל',
  'Earlier financial statements can no longer be relied on': 'אי אפשר עוד להסתמך על דוחות כספיים קודמים',
  'Quarterly results': 'תוצאות רבעוניות',
  'Completed an acquisition or sale': 'הושלמה רכישה או מכירה',
  'Executive or board change': 'שינוי בהנהלה או בדירקטוריון',
  'Signed a major agreement': 'נחתם הסכם מהותי',
  'Ended a major agreement': 'הסתיים הסכם מהותי',
  'Cybersecurity incident': 'אירוע אבטחת מידע',
  'Took on major debt': 'החברה לקחה חוב משמעותי',
  'Restructuring or layoffs': 'ארגון מחדש או פיטורים',
  'Major write-down': 'מחיקת ערך משמעותית',
  'Listing notice from the exchange': 'הודעה מהבורסה על הרישום למסחר',
  'Sold unregistered shares': 'נמכרו מניות לא רשומות',
  'Changed its auditor': 'הוחלף רואה החשבון המבקר',
  'Shareholder vote results': 'תוצאות הצבעה של בעלי המניות',
  'Published information for investors': 'פורסם מידע למשקיעים',
  'Other event': 'אירוע אחר',
  'Company event': 'אירוע בחברה',
};

/** 'NVIDIA CORP: Quarterly report (10-Q)' in Hebrew. Any other title stays as it was published. */
export function translateFiling(title: string, lang: Lang): string {
  const parts = title.match(/^(.*): (.+) \(([^()]+)\)$/);
  if (lang === 'en' || !parts) return title;
  const [, company, events, form] = parts;
  const hebrew = events.split('; ').map((event) => LABELS[event] ?? event).join('; ');
  return `${isolate(company)}: ${isolateLatin(`${hebrew} (${form.replace('amended', 'מתוקן')})`)}`;
}
