import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { currentStock } from '@/src/server/currentStock';
import { NoStock } from '@/src/ui/shell/NoStock';
import { technicalPath } from '@/src/ui/shell/paths';

export const dynamic = 'force-dynamic';

const title = async () => MESSAGES[await getLang()].technical.shell.nav.technical;

export async function generateMetadata(): Promise<Metadata> {
  return { title: await title() };
}

/** Technical without a stock in the address opens the current one. */
export default async function TechnicalPage() {
  const ticker = await currentStock();
  if (ticker) redirect(technicalPath(ticker));
  return <NoStock title={await title()} />;
}
