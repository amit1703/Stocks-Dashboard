import Link from 'next/link';
import type { JSX } from 'react';
import { LIMIT_REACHED } from '@/src/ai/spending';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { AI_COST_PATH } from '@/src/ui/shell/paths';

/** Why something of the AI is missing. When the reader's own spending limit is the reason, with a link to where it is changed. */
export function AiNote({ note }: { note: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages().aiCost;
  return (
    <>
      {translateNote(note, lang)}
      {note.includes(LIMIT_REACHED) && <>{' '}<Link href={AI_COST_PATH} className="text-text underline decoration-rule underline-offset-4 hover:decoration-text">{t.toLimit}</Link></>}
    </>
  );
}
