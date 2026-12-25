'use client';

import type { JSX } from 'react';
import type { Notice } from '@/src/contract/types';
import { useLang } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';

const STYLES: Record<Notice['level'], string> = {
  info: 'border-panel-border bg-panel text-muted',
  warn: 'border-warn/40 bg-warn/10 text-warn',
};

export function Notices({ notices }: { notices: Notice[] }): JSX.Element | null {
  const lang = useLang();
  if (notices.length === 0) return null;
  return (
    <ul className="space-y-2">
      {notices.map((notice) => (
        <li key={notice.text} className={`rounded-2xl border px-5 py-3 text-sm whitespace-pre-line ${STYLES[notice.level]}`}>
          {translateNote(notice.text, lang)}
        </li>
      ))}
    </ul>
  );
}
