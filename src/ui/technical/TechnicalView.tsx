'use client';

import { notFound } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { formatDate } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { earningsCandles } from '@/src/technical/earnings';
import type { Candle, Level, Mark, TechnicalPageData, Timeframe } from '@/src/technical/types';
import { Notices } from '@/src/ui/shell/Notices';
import { StockScreens } from '@/src/ui/shell/StockScreens';
import { WatchlistButton } from '@/src/ui/shell/WatchlistButton';
import { CandleMenu, type ClickedCandle } from './CandleMenu';
import { CandleFigures, LineFigures } from './CandleFigures';
import { changeColor } from './changeColor';
import { LayersMenu, useOverlays } from './LayersMenu';
import { LevelsList } from './LevelsList';
import { ReadoutTable } from './ReadoutTable';
import type { OverlaySwitch } from './overlays';
import { RulesPanel } from './RulesPanel';
import { CHART_HEIGHT, TechnicalChart } from './TechnicalChart';
import { addMark, fetchEarnings, fetchMarks, fetchTechnicalPage, removeMark, UnknownTickerError } from './technicalApi';
import { formatBarTime } from './time';
import { isLevelAt, levelsToChoose, mainOverlays, type LevelChoice } from './chartModel';
import { OutlookStory } from './OutlookStory';
import { SetupStory } from './SetupStory';
import { StoryCard } from './StoryCard';
import { TimeframeTabs } from './TimeframeTabs';
import { useFullScreen } from './useFullScreen';
import { useHiding } from './useHiding';
import { useMarkChange } from './useMarkChange';
import { useStored } from './useStored';
import { useTechSettings } from './useTechSettings';

/** Whether a chart opens with its story alone or with the reader's layers: what was chosen last, on any stock. */
const parseView = (stored: unknown): 'main' | 'all' => (stored === 'all' ? 'all' : 'main');

/** By ticker. A choice that is damaged is left out. */
function parseLevelChoices(stored: unknown): Record<string, LevelChoice[]> {
  if (typeof stored !== 'object' || stored === null) return {};
  const isChoice = (one: Partial<LevelChoice> | null) => typeof one?.price === 'number' && typeof one.on === 'boolean';
  return Object.fromEntries(Object.entries(stored).map(([ticker, list]) => [ticker, Array.isArray(list) ? list.filter(isChoice) : []]));
}

const SECTION = 'text-sm font-medium tracking-wide text-muted uppercase';

/** The technical page of one stock. children: what stands under the figures, such as what the AI adds. */
export function TechnicalView({ ticker, timeframe, focusOnSetup = false, children }: {
  /** focusOnSetup: the chart starts with only what stands out in it, whatever was chosen before. */
  ticker: string; timeframe: Timeframe; focusOnSetup?: boolean; children?: ReactNode;
}): JSX.Element {
  const lang = useLang();
  const messages = useMessages();
  const t = messages.technical.chart;
  const [settings, setSettings] = useTechSettings();
  const [overlays, setOverlays] = useOverlays();
  const chosen = useMemo(() => new Set(overlays ?? []), [overlays]);
  const [view, setView] = useStored('tech.view', parseView);
  const [asked, setAsked] = useState(focusOnSetup);
  const isMain = asked || view !== 'all';
  const showMain = (next: boolean) => { setAsked(false); setView(next ? 'main' : 'all'); };
  const [allChoices, setAllChoices] = useStored('tech.levels', parseLevelChoices);
  const levelChoices = allChoices?.[ticker];
  const [picking, setPicking] = useState(false);   // the candle at which a VWAP starts
  const section = useRef<HTMLElement>(null);
  const [isFull, setFull] = useFullScreen(section);
  const [page, setPage] = useState<TechnicalPageData | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [reportedAt, setReportedAt] = useState<number[] | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'unknown'>('loading');
  const [version, setVersion] = useState(0);
  const [hovered, setHovered] = useState<Candle | null>(null);
  const [clicked, setClicked] = useState<ClickedCandle | null>(null);

  const refetch = useCallback(() => setVersion((n) => n + 1), []);
  const closeMenu = useCallback(() => setClicked(null), []);
  const { busy, failed: changeFailed, run } = useMarkChange(refetch);
  const { shownPage, hide, lastHidden, forget } = useHiding({ page, marks, on: chosen, setOverlays, run });

  useEffect(() => { forget(); setPicking(false); }, [ticker, timeframe, forget]);

  useEffect(() => {
    if (!picking) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPicking(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [picking]);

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

  useEffect(() => {
    let active = true;
    // They come from the SEC and not with the prices, so the chart does not wait, and without them it lacks only their marks.
    fetchEarnings(ticker).then((next) => { if (active) setReportedAt(next); }, () => {});
    return () => { active = false; };
  }, [ticker]);

  if (state === 'unknown') notFound();

  // While another timeframe loads the old chart stays; if it fails, the old chart would stand under the wrong name.
  const shown = page && (page.timeframe === timeframe || state !== 'failed') ? shownPage : null;
  const setup = shown?.setup && shown.setup.events.length > 0 ? shown.setup : null;
  const on = useMemo(() => (isMain && shown ? mainOverlays(shown) : chosen), [isMain, shown, chosen]);
  const levels = useMemo(() => (shown ? levelsToChoose(shown, levelChoices) : []), [shown, levelChoices]);
  const saveChoices = (choices: LevelChoice[]) => setAllChoices({ ...allChoices, [ticker]: choices });

  function changeOverlays(next: OverlaySwitch[]) {
    // Turned on with every level turned off, the switch would seem to do nothing.
    if (next.includes('levels') && !chosen.has('levels') && !levels.some(({ drawn }) => drawn)) saveChoices([]);
    setOverlays(next);
  }

  function toggleLevel(level: Level, isOn: boolean) {
    // While the switch is off no level is drawn, so the one that is pressed comes alone.
    const before = chosen.has('levels') ? levelChoices ?? [] : levels.map((one) => ({ price: one.level.price, on: false }));
    saveChoices([...before.filter(({ price }) => !isLevelAt(level, price)), { price: level.price, on: isOn }]);
    if (!chosen.has('levels')) setOverlays([...chosen, 'levels']);
    const hiding = marks.filter((mark) => mark.kind === 'hiddenLevel' && isLevelAt(level, mark.value));
    if (isOn && hiding.length > 0) void run(() => Promise.all(hiding.map((mark) => removeMark(ticker, mark.id))));
  }

  /** The new line is among the layers, so they are what is shown next, with its switch on. */
  async function startAnchor({ t: start }: Candle) {
    if (!await run(() => addMark(ticker, 'anchor', start))) return;
    setClicked(null);
    setPicking(false);
    showMain(false);
    if (!chosen.has('anchoredVwap')) setOverlays([...chosen, 'anchoredVwap']);
  }

  const loading = state === 'loading' || (state === 'ready' && page?.timeframe !== timeframe);
  const anchors = marks.filter((mark) => mark.kind === 'anchor').sort((a, b) => a.value - b.value);
  const { readout } = page ?? {};
  const reportCandles = useMemo(() => new Set(shown && reportedAt ? earningsCandles(reportedAt, shown.candles, shown.timeframe) : []), [shown, reportedAt]);
  const isReportDay = hovered !== null && reportCandles.has(hovered.t);

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* All that stands over the chart is kept low, so that the candles start near the top of the screen. */}
      <div className="space-y-3">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 sm:gap-x-5 sm:pt-3">
          <h1 className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-[30px] leading-tight font-light tracking-[-0.01em]">
            {ticker}{' '}
            {page && <span className="text-base font-normal tracking-normal text-muted max-sm:hidden"><Ltr>{page.name}</Ltr></span>}
          </h1>
          <StockScreens ticker={ticker} current="technical" />
          {page && readout && (
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <span className="text-xl font-semibold"><Ltr>{formatValue(readout.close, 'perShare', page.currency)}</Ltr></span>
              {readout.changePct !== null && (
                <span className={changeColor(readout.changePct)}><Ltr>{formatChange(readout.changePct / 100, 'pct')}</Ltr></span>
              )}
              <span className="text-sm text-muted max-lg:hidden">{messages.priceAsOf(formatDate(new Date(page.asOf.t * 1000).toISOString(), lang))}</span>
            </div>
          )}
          {page && <div className="ms-auto flex flex-wrap items-center gap-2"><WatchlistButton ticker={ticker} /></div>}
        </header>

        {page && <Notices notices={page.notices} />}

        <section
          ref={section} aria-label={t.chartLabel(ticker)}
          className={isFull ? 'fixed inset-0 z-50 flex flex-col gap-3 bg-bg p-3 sm:p-5' : 'wide-part space-y-3'}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <div className="flex items-center justify-between gap-2.5 max-sm:w-full">
              {isFull && <span className="text-xl font-semibold"><Ltr>{ticker}</Ltr></span>}
              <TimeframeTabs ticker={ticker} timeframe={timeframe} />
              {overlays && !isMain && (
                <LayersMenu
                  timeframe={timeframe} on={overlays} onChange={changeOverlays} page={shown} candle={hovered} reportedAt={reportedAt}
                  anchors={anchors} busy={busy} onRemoveAnchor={(mark) => run(() => removeMark(ticker, mark.id))}
                  levels={levels} onToggleLevel={toggleLevel} onNewAnchor={() => { forget(); setPicking(true); }}
                />
              )}
            </div>
          </div>
          {shown && setup && (
            <StoryCard accent="border-setup" mainLabel={t.onlySetup} isMain={isMain} onMain={showMain} hiddenWhenLow={isFull}>
              <h2 className="text-lg leading-snug font-semibold text-setup">{t.setupNames[setup.group]}</h2>
              <p className="mt-0.5 text-sm"><SetupStory events={setup.events} complete={shown.asOf.complete} inline /></p>
            </StoryCard>
          )}
          {shown && !setup && (
            <StoryCard accent="border-rule" mainLabel={t.mainView} isMain={isMain} onMain={showMain} hiddenWhenLow={isFull}>
              <OutlookStory page={shown} />
            </StoryCard>
          )}
          {changeFailed && <p role="alert" className="text-sm text-warn">{t.changeFailed}</p>}

          {state === 'failed' && (
            <div role="alert" className={`flex flex-wrap items-center gap-4 ${shown ? '' : `content-center justify-center ${CHART_HEIGHT}`}`}>
              <p className="text-warn">{shown ? t.updateFailed : t.failed}</p>
              <button type="button" onClick={refetch} className="cursor-pointer rounded-[10px] border border-line px-4 py-2 text-sm font-medium hover:border-faint">
                {messages.tryAgain}
              </button>
            </div>
          )}
          {shown && overlays ? (
            <div aria-busy={loading} className={`transition-opacity ${isFull ? 'flex min-h-0 flex-1 flex-col gap-2' : 'space-y-4'} ${loading ? 'opacity-50' : ''}`}>
              <div className={`relative ${isFull ? 'min-h-0 flex-1' : ''}`}>
                <TechnicalChart
                  page={shown} on={on} isMain={isMain} isFull={isFull} reportedAt={reportedAt ?? undefined} onHover={setHovered}
                  levelChoices={levelChoices}
                  onCandlePick={picking ? (candle) => { if (!loading && !busy) void startAnchor(candle); } : undefined}
                  onCandleMenu={(candle, point) => { if (!loading) setClicked({ candle, ...point }); }}
                  onItemClick={isMain || picking ? undefined : (item) => { if (!loading && !busy) hide(item); }}
                />
                {/* Over the top of the price scale, where there are no candles and no labels of levels. */}
                <button
                  type="button" aria-label={isFull ? t.leaveFullScreen : t.fullScreen} title={isFull ? t.leaveFullScreen : t.fullScreen}
                  aria-pressed={isFull} onClick={() => setFull(!isFull)}
                  className="absolute top-0 right-0 z-10 flex size-9 cursor-pointer items-center justify-center rounded-full bg-panel text-muted hover:bg-panel-border hover:text-text"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 fill-none stroke-current stroke-[1.75]" strokeLinecap="round" strokeLinejoin="round">
                    <path d={isFull ? 'M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4' : 'M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4'} />
                  </svg>
                </button>
                {hovered && (
                  // Over the chart, so that nothing moves when they appear. On a wide screen the price scale at the right stays free. The pointer still reaches the chart.
                  <div className={`pointer-events-none absolute right-10 left-0 z-10 mx-auto w-fit space-y-0.5 rounded-xl bg-bg/85 px-1 py-1 sm:right-20 sm:px-2 ${picking ? 'top-14' : 'top-0'}`}>
                    <CandleFigures page={shown} candle={hovered} />
                    <LineFigures page={shown} on={on} candle={hovered} reported={on.has('earnings') && isReportDay} />
                  </div>
                )}
                {picking && (
                  <div role="status" className="absolute inset-x-0 top-1 z-10 mx-auto flex w-fit max-w-[calc(100%-6rem)] items-center gap-3 rounded-full border border-panel-border bg-panel py-1.5 ps-4 pe-1.5 text-sm shadow-xl">
                    <span>{t.pickCandle}</span>
                    <button type="button" aria-label={t.close} onClick={() => setPicking(false)} className="size-7 cursor-pointer rounded-full text-muted hover:bg-panel-border hover:text-text">✕</button>
                  </div>
                )}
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
                    onAnchor={() => void startAnchor(clicked.candle)}
                  />
                )}
              </div>
              <div className="flex flex-wrap justify-between gap-x-8 gap-y-1 text-xs text-muted">
                <p>
                  {t.source(t.sources[shown.source], formatBarTime(shown.asOf.t, shown.timeframe, lang))}
                  {!shown.asOf.complete && ` · ${t.sessionOpen}`}
                </p>
                {!isMain && !isFull && <p>{t.clickHint}</p>}
                {/* The licence of the chart library asks for its notice and this link. */}
                <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer" dir="ltr" className="hover:text-text hover:underline">
                  TradingView Lightweight Charts™, Copyright © 2025 TradingView, Inc.
                </a>
              </div>
            </div>
          ) : state !== 'failed' && (
            <p role="status" className={`flex items-center justify-center text-muted ${CHART_HEIGHT}`}>{t.loading}</p>
          )}
        </section>
      </div>

      {page && settings && (
        <>
          <section aria-labelledby="readout">
            <h2 id="readout" className={SECTION}>{t.readout}</h2>
            {/* The picture is told once, over the chart. These are the figures behind it, for a reader who wants them. */}
            <details className="mt-2">
              <summary className="w-fit cursor-pointer py-2 text-muted hover:text-text">{t.readoutOpen}</summary>
              <p className="mt-2 mb-6 text-sm text-muted">{t.readoutNote}</p>
              <ReadoutTable readout={page.readout} currency={page.currency} />
            </details>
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
