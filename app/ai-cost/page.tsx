import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { AiCost } from '@/src/ui/ai/AiCost';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].aiCost.title };
}

/** What the AI cost this month, and the limit where it stops. */
export default function AiCostPage() {
  return (
    <main className="mx-auto max-w-[1296px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12">
      <AiCost />
    </main>
  );
}
