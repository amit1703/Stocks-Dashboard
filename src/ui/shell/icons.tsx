import type { JSX } from 'react';

const PATHS = {
  search: 'M11 4.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM16 16l4.5 4.5',
  // Points to where the reading goes on: left on a Hebrew page. The link that holds it turns it on an English page.
  arrow: 'M19 12H5M11 6l-6 6 6 6',
  home: 'M4 11l8-7 8 7v8.5a.5.5 0 01-.5.5H15v-6H9v6H4.5a.5.5 0 01-.5-.5z',
  watchlist: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  fundamentals: 'M5 20V11M12 20V4M19 20v-6',
  technical: 'M7 3v3M7 14v4M17 6v3M17 16v5M5 6h4v8H5zM15 9h4v7h-4z',
  news: 'M5 5h14v14H5zM8 9h8M8 12.5h8M8 16h5',
  investors: 'M5 5h14v10H10l-4 4v-4H5z',
  buyers: 'M8 19V5M4.5 8.5L8 5l3.5 3.5M16 5v14M12.5 15.5L16 19l3.5-3.5',
};
export type IconName = keyof typeof PATHS;

export const Icon = ({ name, className = 'size-5' }: { name: IconName; className?: string }): JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
    <path d={PATHS[name]} />
  </svg>
);

/** The mark of the site: three rising bars. It stands where a logo would, and leads home. */
export const Mark = ({ className = 'size-[22px]' }: { className?: string }): JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" className={`shrink-0 ${className}`}>
    <path d="M5 19v-5M12 19V10M19 19V5" />
  </svg>
);
