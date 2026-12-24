'use client';

import { useLayoutEffect, useRef, type JSX } from 'react';
import type { CardId } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { getExplanation } from '@/src/explain';
import { cardTitle } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { ExplanationPart } from '@/src/ui/explain/ExplanationBlock';
import { CardChart, cardForView } from './CardChart';
import { visibleCount } from './chartData';
import { FiguresTable } from './FiguresTable';

/** One chart on a screen of its own: larger, with the full explanation and every number behind it. */
export function LearnMoreDialog({ card, page, view, range, previous, next, onShow, onClose }: {
  card: CardData; page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4;
  previous?: CardId; next?: CardId; onShow: (id: CardId) => void; onClose: () => void;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // Closing it, and not only removing it, returns the focus to the button that opened it.
    return () => element.close();
  }, []);
  useLayoutEffect(() => { content.current!.scrollTop = 0; }, [card.id]);

  const { periods } = page[view];
  const { what, thisPeriod, periodHeading, learnMore, typeNote } = getExplanation(card, periods, page.company, view, lang);
  const hasFigures = card.status !== 'unavailable' && card.id !== 'valuation';
  const step = (id: CardId | undefined, label: string) => id && (
    <button type="button" onClick={() => onShow(id)} className="cursor-pointer text-start hover:underline">
      <span className="block text-sm text-muted">{label}</span>
      {cardTitle(id, lang)}
    </button>
  );

  return (
    <dialog
      ref={dialog}
      aria-labelledby="learn-more-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="m-auto h-dvh max-h-none w-full max-w-none bg-bg text-text backdrop:bg-black/70 sm:h-[calc(100dvh-4rem)] sm:w-[calc(100%-4rem)] sm:max-w-[1080px] sm:border sm:border-panel-border"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-panel-border px-5 py-3 sm:px-10">
          <p className="text-sm text-muted">{t.dialogContext(page.company.ticker, view)}</p>
          <button type="button" onClick={onClose} className="cursor-pointer rounded-sm border border-panel-border px-4 py-1.5 text-sm hover:border-text">
            {t.close}
          </button>
        </div>
        <div ref={content} className="flex-1 overflow-y-auto px-5 py-6 sm:px-10 sm:py-8">
          <h2 id="learn-more-title" className="font-serif text-4xl font-medium">{cardTitle(card.id, lang)}</h2>
          <p className="mt-2 max-w-[65ch] text-lg text-muted">{what}</p>
          <div className="mt-8">
            <CardChart card={card} page={page} view={view} range={range} size="standard" />
            {card.status === 'partial' && card.note && <p className="mt-3 text-sm text-warn">{translateNote(card.note, lang)}</p>}
          </div>
          {thisPeriod !== null && (
            <div className="mt-8 border-y border-panel-border py-5 text-lg">
              <ExplanationPart heading={periodHeading} body={thisPeriod} />
            </div>
          )}
          <div className="mt-8 grid gap-x-12 gap-y-7 md:grid-cols-2">
            {learnMore.map((part) => <ExplanationPart key={part.heading} {...part} />)}
            {typeNote !== null && <ExplanationPart heading={t.forThisKind} body={typeNote} />}
          </div>
          {hasFigures && (
            <div className="mt-10">
              <h3 className="mb-2 text-lg font-semibold">{t.allFigures}</h3>
              <FiguresTable
                card={cardForView(card, view)} periods={periods} count={visibleCount(view, range)} currency={page.company.currency}
              />
            </div>
          )}
          <nav aria-label={t.otherCharts} className="mt-10 flex justify-between gap-6 border-t border-panel-border pt-5">
            <div>{step(previous, t.previous)}</div>
            <div>{step(next, t.next)}</div>
          </nav>
        </div>
      </div>
    </dialog>
  );
}
