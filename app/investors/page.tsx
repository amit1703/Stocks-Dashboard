import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { VoicesPanel } from '@/src/ui/voices/VoicesPanel';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].voices.title };
}

/** What the investors in src/voices/people.ts say in their videos. */
export default function InvestorsPage() {
  return (
    <main className="mx-auto max-w-[1296px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12">
      <VoicesPanel />
    </main>
  );
}
