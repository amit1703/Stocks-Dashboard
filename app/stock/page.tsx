import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { currentStock } from '@/src/server/currentStock';
import { NoStock } from '@/src/ui/shell/NoStock';
import { stockPath } from '@/src/ui/shell/paths';

export const dynamic = 'force-dynamic';

const title = async () => MESSAGES[await getLang()].technical.shell.nav.fundamentals;

export async function generateMetadata(): Promise<Metadata> {
  return { title: await title() };
}

/** Fundamentals without a stock in the address opens the current one. */
export default async function FundamentalsPage() {
  const ticker = await currentStock();
  if (ticker) redirect(stockPath(ticker));
  return <NoStock title={await title()} />;
}
