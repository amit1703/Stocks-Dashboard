import type { Metadata } from 'next';
import Link from 'next/link';
import { SearchBox } from '@/src/ui/shell/SearchBox';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Fundamentals', template: '%s · Fundamentals' },
  description: 'Quarterly fundamentals of US-listed companies, explained in plain English.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>
        <div className="sticky top-0 z-40 border-b border-panel-border bg-bg">
          <nav className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
            <Link href="/" className="font-serif text-xl font-semibold">Fundamentals</Link>
            {/* On a phone the search box takes its own row under the two links. */}
            <div className="order-last w-full sm:order-none sm:w-auto sm:max-w-md sm:flex-1">
              <SearchBox />
            </div>
            <Link href="/glossary" className="text-muted hover:text-text">Glossary</Link>
          </nav>
        </div>
        {children}
      </body>
    </html>
  );
}
