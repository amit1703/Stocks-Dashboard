import { dirOf, parseLang } from './lang';

test('English is the default, and Hebrew reads right to left', () => {
  expect([undefined, '', 'fr', 'en', 'he'].map(parseLang)).toEqual(['en', 'en', 'en', 'en', 'he']);
  expect([dirOf('en'), dirOf('he')]).toEqual(['ltr', 'rtl']);
});
