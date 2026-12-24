import type { JSX } from 'react';
import type { Notice } from '@/src/contract/types';

const STYLES: Record<Notice['level'], string> = {
  info: 'border-panel-border bg-panel text-muted',
  warn: 'border-warn/40 bg-warn/10 text-warn',
};

export function Notices({ notices }: { notices: Notice[] }): JSX.Element | null {
  if (notices.length === 0) return null;
  return (
    <ul className="space-y-2">
      {notices.map((notice) => (
        <li key={notice.text} className={`rounded-sm border px-4 py-3 text-sm ${STYLES[notice.level]}`}>
          {notice.text}
        </li>
      ))}
    </ul>
  );
}
