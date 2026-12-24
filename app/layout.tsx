import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fundamentals',
  description: 'Quarterly fundamentals of US-listed companies, explained in plain English.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
