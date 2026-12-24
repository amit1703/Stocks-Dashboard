import { cookies } from 'next/headers';
import { LANG_COOKIE, parseLang, type Lang } from './lang';

/** The language of the current request, for server components. */
export async function getLang(): Promise<Lang> {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}
