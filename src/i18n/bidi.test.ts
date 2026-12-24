import { isolateLatin, stripIsolates } from './bidi';

const show = (text: string) => isolateLatin(text).replaceAll('\u2066', '[').replaceAll('\u2069', ']');

test.each([
  ['עמד על -$1.2B, ירידה', 'עמד על [-$1.2B], ירידה'],              // a minus must stay before its number
  ['ברבעון Q3 FY27, עלייה', 'ברבעון [Q3 FY27], עלייה'],           // one label stays in one piece
  ['Amazon, Microsoft ו-Google.', '[Amazon], [Microsoft] ו-[Google].'], // a list runs in Hebrew order
  ['ב-50% מהמקרים', 'ב-[50%] מהמקרים'],                            // a Hebrew prefix keeps its hyphen
  ['מכפיל (P/FCF) או R&D', 'מכפיל ([P/FCF]) או [R&D]'],
  ['לקובץ .env.local בתיקייה', 'לקובץ [.env.local] בתיקייה'],
  ['-TWD 2.9T', '[-TWD 2.9T]'],
  ['רק עברית.', 'רק עברית.'],
])('%s', (text, expected) => {
  expect(show(text)).toBe(expected);
  expect(stripIsolates(isolateLatin(text))).toBe(text);
});
