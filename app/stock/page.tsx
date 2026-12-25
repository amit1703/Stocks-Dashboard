import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { StrongCompanies } from '@/src/ui/stock/StrongCompanies';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].technical.shell.nav.fundamentals };
}

/** Fundamentals without a stock in the address. */
export default function FundamentalsPage() {
  return <StrongCompanies />;
}
