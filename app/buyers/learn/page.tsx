import type { Metadata } from 'next';
import Link from 'next/link';
import { loadBuyersContent } from '@/src/explain/buyersContent';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { ExplanationPart } from '@/src/ui/explain/ExplanationPart';
import { TITLE } from '@/src/ui/shell/type';

export async function generateMetadata(): Promise<Metadata> {
  return { title: loadBuyersContent(await getLang()).title };
}

export default async function BuyersLearnPage() {
  const lang = await getLang();
  const t = MESSAGES[lang].buyers;
  const content = loadBuyersContent(lang);
  return (
    <main className="mx-auto max-w-[1296px] px-5 pt-6 pb-24 sm:px-8 sm:pt-10 xl:px-12">
      <Link href="/buyers" className="inline-block rounded-[10px] border border-line px-4 py-2 text-sm font-medium hover:border-faint">
        <span aria-hidden="true" className="inline-block rtl:-scale-x-100">←</span> {t.menu}
      </Link>
      <h1 className={`mt-10 ${TITLE} lg:text-[48px]`}>{content.title}</h1>
      <p className="mt-4 max-w-[60ch] text-lg text-muted">{content.what}</p>
      {(['insiders', 'funds'] as const).map((part) => (
        <section key={part} id={part} aria-labelledby={`learn-${part}`} className="mt-14 scroll-mt-24">
          <h2 id={`learn-${part}`} className="text-2xl font-semibold tracking-tight">{t.parts[part]}</h2>
          <div className="mt-6 grid gap-x-16 gap-y-9 text-lg md:grid-cols-2">
            {content[part].map(({ heading, body }) => <ExplanationPart key={heading} heading={heading} body={body} />)}
          </div>
        </section>
      ))}
    </main>
  );
}
