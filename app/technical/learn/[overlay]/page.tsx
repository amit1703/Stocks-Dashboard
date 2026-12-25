import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LEARN_PARTS, loadOverlayContent, OVERLAYS_WITH_HELP } from '@/src/explain/technicalContent';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { ExplanationPart } from '@/src/ui/explain/ExplanationPart';
import { technicalPath, timeframeFromQuery } from '@/src/ui/shell/paths';
import { TITLE } from '@/src/ui/shell/type';

interface Props { params: Promise<{ overlay: string }>; searchParams: Promise<{ ticker?: string | string[]; tf?: string | string[] }>; }

const overlayFromParam = (overlay: string) => OVERLAYS_WITH_HELP.find((id) => id === overlay);

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const id = overlayFromParam((await params).overlay);
  return id ? { title: loadOverlayContent(id, await getLang()).title } : {};
}

export default async function LearnPage({ params, searchParams }: Props) {
  const id = overlayFromParam((await params).overlay);
  if (!id) notFound();
  const lang = await getLang();
  const t = MESSAGES[lang];
  const { parts, backToList } = t.technical.shell;
  const { title, what, learnMore } = loadOverlayContent(id, lang);
  const query = await searchParams;
  const ticker = typeof query.ticker === 'string' && query.ticker ? query.ticker.toUpperCase() : null;
  return (
    <main className="mx-auto max-w-[1296px] px-5 pt-6 pb-24 sm:px-8 sm:pt-10 xl:px-12">
      <Link
        href={ticker ? technicalPath(ticker, timeframeFromQuery(query)) : '/technical'}
        className="inline-block rounded-[10px] border border-line px-4 py-2 text-sm font-medium hover:border-faint"
      >
        <span aria-hidden="true" className="inline-block rtl:-scale-x-100">←</span> {ticker ? t.backTo(ticker) : backToList}
      </Link>
      <h1 className={`mt-10 ${TITLE} lg:text-[48px]`}>{title}</h1>
      <p className="mt-4 max-w-[60ch] text-lg text-muted">{what}</p>
      <section aria-label={t.fullExplanation} className="mt-14 grid gap-x-16 gap-y-9 text-lg md:grid-cols-2">
        {LEARN_PARTS.map((part) => <ExplanationPart key={part} level="h2" heading={parts[part]} body={learnMore[part]} />)}
      </section>
    </main>
  );
}
