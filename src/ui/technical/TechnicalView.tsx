'use client';

import { notFound } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type JSX, type ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { formatDate } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { Candle, Mark, TechnicalPageData, Timeframe } from '@/src/technical/types';
import { Notices } from '@/src/ui/shell/Notices';
import { WatchlistButton } from '@/src/ui/shell/WatchlistButton';
import { CandleMenu, type ClickedCandle } from './CandleMenu';
import { changeColor } from './changeColor';
import { HoverLegend } from './HoverLegend';
import { LevelsList } from './LevelsList';
import { OverlaySwitches, useOverlays } from './OverlaySwitches';
import { ReadoutTable } from './ReadoutTable';
import { RulesPanel } from './RulesPanel';
import { CHART_HEIGHT, TechnicalChart } from './TechnicalChart';
import { addMark, fetchMarks, fetchTechnicalPage, removeMark, UnknownTickerError } from './technicalApi';
import { formatAnchor, formatBarTime } from './time';
import { TimeframeTabs } from './TimeframeTabs';
import { useHiding } from './useHiding';
import { useMarkChange } from './useMarkChange';
import { useTechSettings } from './useTechSettings';

const SECTION = 'text-sm font-medium tracking-wide text-muted uppercase';

/** The technical page of one stock. children: what stands under the figures, such as the AI opinion. */
export function TechnicalView({ ticker, timeframe, children }: {
  ticker: string; timeframe: Timeframe; children?: ReactNode;
}): JSX.Element {
  const lang = useLang();
  const messages = useMessages();
  const t = messages.technical.chart;
  const [settings, setSettings] = useTechSettings();
  const [overlays, setOverlays] = useOverlays();
  const on = useMemo(() => new Set(overlays ?? []), [overlays]);
  const [page, setPage] = useState<TechnicalPageData | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'unknown'>('loading');
  const [version, setVersion] = useState(0);
  const [hovered, setHovered] = useState<Candle | null>(null);
  const [clicked, setClicked] = useState<ClickedCandle | null>(null);

  const refetch = useCallback(() => setVersion((n) => n + 1), []);
  const closeMenu = useCallback(() => setClicked(null), []);
  const { busy, failed: changeFailed, run } = useMarkChange(refetch);
  const { shownPage, hide, lastHidden, forget } = useHiding({ page, marks, on, setOverlays, run });

  useEffect(forget, [ticker, timeframe, forget]);

  useEffect(() => {
    if (!settings) return;
    let active = true;
    setState('loading');
    setClicked(null);
    fetchTechnicalPage(ticker, timeframe, settings).then(
      (next) => { if (active) { setPage(next); setState('ready'); } },
      (error) => { if (active) setState(error instanceof UnknownTickerError ? 'unknown' : 'failed'); },
    );
    return () => { active = false; };
  }, [ticker, timeframe, settings, version]);

  useEffect(() => {
    let active = true;
    // Without them the chart still works; only the lists of the owner's own marks stay as they were.
    fetchMarks(ticker).then((next) => { if (active) setMarks(next); }, () => {});
    return () => { active = false; };
  }, [ticker, version]);

  if (state === 'unknown') notFound();

  // While another timeframe loads the old chart stays; if it fails, the old chart would stand under the wrong name.
  const shown = page && (page.timeframe === timeframe || state !== 'failed') ? shownPage : null;
  const loading = state === 'loading' || (state === 'ready' && page?.timeframe !== timeframe);
  const anchors = marks.filter((mark) => mark.kind === 'anchor').sort((a, b) => a.value - b.value);
  const { readout } = page ?? {};

  return (
    <div className="space-y-10 sm:space-y-12">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-6 sm:pt-10">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-baseline gap-x-4 text-5xl font-semibold tracking-tight sm:text-6xl">
            {ticker}{' '}
            {page && <span className="text-xl font-normal tracking-normal text-muted sm:text-2xl"><Ltr>{page.name}</Ltr></span>}
          </h1>
          {page && readout && (
            <div className="mt-3 flex flex-wrap items-baseline gap-x-3">
              <span className="text-xl font-semibold"><Ltr>{formatValue(readout.close, 'perShare', page.currency)}</Ltr></span>
              {readout.changePct !== null && (
                <span className={changeColor(readout.changePct)}><Ltr>{formatChange(readout.changePct / 100, 'pct')}</Ltr></span>
              )}
              <span className="text-sm text-muted">{messages.priceAsOf(formatDate(new Date(page.asOf.t * 1000).toISOString(), lang))}</span>
            </div>
          )}
        </div>
        {page && <WatchlistButton ticker={ticker} />}
      </header>

      {page && <Notices notices={page.notices} />}

      <section aria-label={t.chartLabel(ticker)} className="space-y-5">
        <TimeframeTabs ticker={ticker} timeframe={timeframe} />
        {overlays && <OverlaySwitches timeframe={timeframe} hasAnchors={anchors.length > 0} on={overlays} onChange={setOverlays} />}
        {anchors.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {anchors.map((mark) => {
              const date = formatAnchor(mark.value, lang);
              return (
                <li key={mark.id} className="flex items-center gap-2 rounded-full bg-panel py-1.5 ps-3.5 pe-2 text-sm">
                  {t.customAnchor(date)}
                  <button
                    type="button" disabled={busy} aria-label={t.removeAnchor(date)}
                    onClick={() => run(() => removeMark(ticker, mark.id))}
                    className="size-6 cursor-pointer rounded-full text-muted hover:bg-panel-border hover:text-text"
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {changeFailed && <p role="alert" className="text-sm text-warn">{t.changeFailed}</p>}

        {state === 'failed' && (
          <div role="alert" className={`flex flex-wrap items-center gap-4 ${shown ? '' : `content-center justify-center ${CHART_HEIGHT}`}`}>
            <p className="text-warn">{shown ? t.updateFailed : t.failed}</p>
            <button type="button" onClick={refetch} className="cursor-pointer rounded-full bg-panel px-5 py-2 text-sm font-medium hover:bg-panel-border">
              {messages.tryAgain}
            </button>
          </div>
        )}
        {shown && overlays ? (
          <div aria-busy={loading} className={`space-y-4 transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <HoverLegend page={shown} on={on} candle={hovered} />
            <div className="relative">
              <TechnicalChart
                page={shown} on={on} onHover={setHovered}
                onCandleClick={(candle, point) => { if (!loading) setClicked({ candle, ...point }); }}
                onItemClick={(item) => { if (!loading && !busy) hide(item); }}
              />
              {lastHidden && (
                <div role="status" className="absolute inset-x-0 bottom-9 z-10 mx-auto flex w-fit max-w-full items-center gap-3 rounded-full border border-panel-border bg-panel py-1.5 ps-4 pe-1.5 text-sm shadow-xl">
                  <span>{t.nowHidden(lastHidden.name)}</span>
                  <button
                    type="button" disabled={busy} onClick={lastHidden.bringBack}
                    className="cursor-pointer rounded-full bg-text px-3 py-1 font-medium text-bg hover:opacity-90 disabled:opacity-60"
                  >
                    {t.bringBack}
                  </button>
                  <button type="button" aria-label={t.close} onClick={forget} className="size-7 cursor-pointer rounded-full text-muted hover:bg-panel-border hover:text-text">✕</button>
                </div>
              )}
              {clicked && (
                <CandleMenu
                  clicked={clicked} timeframe={shown.timeframe} busy={busy} onClose={closeMenu}
                  onAnchor={async () => { if (await run(() => addMark(ticker, 'anchor', clicked.candle.t))) setClicked(null); }}
                />
              )}
            </div>
            <div className="flex flex-wrap justify-between gap-x-8 gap-y-1 text-xs text-muted">
              <p>
                {t.source(t.sources[shown.source], formatBarTime(shown.asOf.t, shown.timeframe, lang))}
                {!shown.asOf.complete && ` · ${t.sessionOpen}`}
              </p>
              <p>{t.clickHint}</p>
            </div>
          </div>
        ) : state !== 'failed' && (
          <p role="status" className={`flex items-center justify-center text-muted ${CHART_HEIGHT}`}>{t.loading}</p>
        )}
      </section>

      {page && settings && (
        <>
          <section aria-labelledby="readout">
            <h2 id="readout" className={SECTION}>{t.readout}</h2>
            <p className="mt-2 mb-6 text-sm text-muted">{t.readoutNote}</p>
            <ReadoutTable readout={page.readout} currency={page.currency} />
          </section>
          {children}
          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
            <section aria-labelledby="levels">
              <h2 id="levels" className={`${SECTION} mb-6`}>{t.levelsTitle}</h2>
              <p className="-mt-4 mb-4 text-sm text-muted">{t.levelsNote}</p>
              <LevelsList page={page} marks={marks} onChanged={refetch} />
            </section>
            <section aria-labelledby="rules">
              <h2 id="rules" className={`${SECTION} mb-6`}>{t.rules}</h2>
              <RulesPanel settings={settings} onChange={setSettings} />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
