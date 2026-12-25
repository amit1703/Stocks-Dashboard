'use client';

import { Fragment, useEffect, useId, useRef, useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { formatChange, formatValue } from '@/src/contract/format';
import type { Candle, Level, Mark, TechnicalPageData, Timeframe } from '@/src/technical/types';
import { lineFigures } from './CandleFigures';
import { OverlayHelp } from './help/OverlayHelp';
import { emptySides, LEVEL_COLORS, levelNames } from './levelNames';
import { DEFAULT_ON, OVERLAY_COLORS, OVERLAY_IDS, overlaysFor, type OverlaySwitch } from './overlays';
import { formatAnchor } from './time';
import { useStored } from './useStored';

/** The choices made before there were earnings marks, which nobody has turned off yet. */
function choicesBeforeEarnings(): unknown {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem('tech.overlays.2') ?? 'null');
    return Array.isArray(stored) ? [...stored, 'earnings'] : undefined;
  } catch {
    return undefined;
  }
}

function parse(stored: unknown): OverlaySwitch[] {
  const choices = stored ?? choicesBeforeEarnings();
  return Array.isArray(choices) ? OVERLAY_IDS.filter((id) => choices.includes(id)) : DEFAULT_ON;
}

/** What is drawn, over all timeframes. A switch that a timeframe lacks keeps its state for the others. */
export const useOverlays = () => useStored('tech.overlays.3', parse);

interface Props {
  timeframe: Timeframe;
  on: OverlaySwitch[];
  onChange: (on: OverlaySwitch[]) => void;
  /** The starts of the owner's VWAPs, oldest first. */
  anchors: Mark[];
  onRemoveAnchor: (anchor: Mark) => void;
  busy: boolean;
  /** Every level that can be drawn, highest first. */
  levels: { level: Level; drawn: boolean }[];
  onToggleLevel: (level: Level, on: boolean) => void;
  /** Lets the reader choose the candle at which a new VWAP starts. */
  onNewAnchor: () => void;
  /** For the value of each line at the candle under the pointer, or at the last one. */
  page: TechnicalPageData | null;
  candle: Candle | null;
  /** Null until it is known, and when it could not be found out. */
  reportedAt: number[] | null;
}

/** One button that opens the list of everything the chart can draw, so that the chart itself starts near the top. */
export function LayersMenu({ timeframe, on, onChange, anchors, onRemoveAnchor, busy, levels, onToggleLevel, onNewAnchor, page, candle, reportedAt }: Props): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const [open, setOpen] = useState(false);
  const [levelsOpen, setLevelsOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const levelsId = useId();

  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const offered = overlaysFor(timeframe, anchors.length > 0);
  const values = new Map(page ? lineFigures(page, new Set(OVERLAY_IDS), candle, t, lang).map((line) => [line.id, line.text]) : []);
  if (reportedAt?.length === 0) values.set('earnings', t.noneFound);
  const names = levelNames(page?.levels ?? []);
  const toggle = (id: OverlaySwitch) => onChange(on.includes(id) ? on.filter((one) => one !== id) : [...on, id]);
  return (
    <div ref={wrapper} className="relative">
      <button
        ref={button} type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-line px-3.5 py-2 text-sm whitespace-nowrap hover:border-faint"
      >
        {t.layers}
        <span className="text-muted"><Ltr>{`${offered.filter((id) => on.includes(id)).length}/${offered.length}`}</Ltr></span>
      </button>
      {open && (
        <div
          id={panelId} role="group" aria-label={t.shownOnChart}
          className="absolute end-0 top-full z-30 mt-2 max-h-[70vh] w-80 max-w-[calc(100vw-2.5rem)] overflow-y-auto rounded-2xl border border-panel-border bg-panel p-2 shadow-xl sm:start-0 sm:end-auto"
        >
          {offered.map((id) => {
            const isOn = on.includes(id);
            const hasLevels = id === 'levels' && levels.length > 0;
            return (
              <Fragment key={id}>
                <div className="flex items-center gap-1 pe-1">
                  <button
                    type="button" aria-label={t.overlays[id]} aria-pressed={isOn} onClick={() => toggle(id)}
                    className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-start text-sm text-muted hover:bg-panel-border aria-pressed:text-text"
                  >
                    <span
                      aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${isOn ? '' : 'opacity-25'}`}
                      style={{ background: OVERLAY_COLORS[id] }}
                    />
                    {t.overlays[id]}
                    <span className="ms-auto text-muted">{isOn ? <Ltr>{values.get(id)}</Ltr> : t.off}</span>
                  </button>
                  {hasLevels && (
                    <button
                      type="button" aria-label={t.chooseLevels} title={t.chooseLevels} aria-expanded={levelsOpen} aria-controls={levelsOpen ? levelsId : undefined}
                      onClick={() => setLevelsOpen(!levelsOpen)}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-panel-border hover:text-text"
                    >
                      <svg viewBox="0 0 16 16" aria-hidden="true" className={`size-4 fill-none stroke-current stroke-[1.75] ${levelsOpen ? 'rotate-180' : ''}`} strokeLinecap="round" strokeLinejoin="round"><path d="M4 6l4 4 4-4" /></svg>
                    </button>
                  )}
                  {id === 'pivots' ? <span className="size-6" /> : <OverlayHelp id={id} />}
                </div>
                {hasLevels && levelsOpen && page && (
                  <ul id={levelsId} aria-label={t.overlays.levels} className="mb-1 ms-6 border-s border-panel-border ps-1">
                    {levels.map(({ level, drawn }) => (
                      <li key={level.id}>
                        <button
                          type="button" disabled={busy} aria-pressed={isOn && drawn} onClick={() => onToggleLevel(level, !(isOn && drawn))}
                          className="flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-start text-sm text-muted hover:bg-panel-border disabled:cursor-default aria-pressed:text-text"
                        >
                          <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${isOn && drawn ? '' : 'opacity-25'}`} style={{ background: LEVEL_COLORS[level.kind] }} />
                          <span className="whitespace-nowrap">{t.levelKinds[level.kind]}</span>
                          {names.has(level.id) && level.kind !== 'atPrice' && !level.weak && <Ltr className="text-muted">{names.get(level.id)}</Ltr>}
                          {level.weak && <span className="text-muted">{t.weak}</span>}
                          <span className="ms-auto"><Ltr>{formatValue(level.price, 'perShare', page.currency)}</Ltr></span>
                          <span className="w-13 text-end text-muted"><Ltr>{formatChange(level.price / page.readout.close - 1, 'pct')}</Ltr></span>
                        </button>
                      </li>
                    ))}
                    {emptySides(page).map(({ side, atExtreme }) => (
                      <li key={side} className="px-2.5 py-1.5 text-sm text-muted">{t.noLevelOn(side, atExtreme)}</li>
                    ))}
                  </ul>
                )}
              </Fragment>
            );
          })}
          {anchors.length > 0 && (
            <ul className="mt-1 border-t border-panel-border pt-1">
              {anchors.map((mark) => {
                const date = formatAnchor(mark.value, lang);
                return (
                  <li key={mark.id} className="flex min-h-10 items-center justify-between gap-2 ps-2.5 pe-1 text-sm">
                    {t.customAnchor(date)}
                    <button
                      type="button" disabled={busy} aria-label={t.removeAnchor(date)} onClick={() => onRemoveAnchor(mark)}
                      className="size-8 cursor-pointer rounded-full text-muted hover:bg-panel-border hover:text-text"
                    >
                      ✕
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-1 border-t border-panel-border pt-1">
            <button
              type="button" disabled={busy} onClick={() => { setOpen(false); onNewAnchor(); }}
              className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-start text-sm hover:bg-panel-border"
            >
              <span aria-hidden="true" className="w-2.5 text-center text-muted">+</span>
              {t.newAnchor}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
