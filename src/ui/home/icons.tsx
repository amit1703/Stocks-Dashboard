import type { JSX } from 'react';

const PATHS = {
  movers: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  reports: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  investors: 'M4 5h16v11H11l-5 4v-4H4z',
  setups: 'M7 4v3M7 15v5M5 7h4v8H5zM17 3v5M17 14v5M15 8h4v6h-4z',
  news: 'M4 5h16v14H4zM8 9h8M8 12h8M8 15h5',
  morning: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  afternoon: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  evening: 'M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z',
};
export type IconName = keyof typeof PATHS;

export const Icon = ({ name, className }: { name: IconName; className?: string }): JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d={PATHS[name]} />
  </svg>
);
