'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { Mark, TechnicalPageData } from '@/src/technical/types';
import { keyLineId, keyLinesOf } from './chartModel';
import { levelNames } from './levelNames';
import type { OverlaySwitch } from './overlays';
import type { ChartItem } from './TechnicalChart';
import { addMark, removeMark } from './technicalApi';
import { formatAnchor } from './time';

interface Hidden { name: string; bringBack: () => void; }

/**
 * Hides what was clicked on the chart, and can bring the last such thing back. A switch is turned off; a level or an
 * anchored VWAP is a mark of the stock, which is saved, so until the page has loaded again `page` leaves it out here.
 */
export function useHiding({ page, marks, on, setOverlays, run }: {
  page: TechnicalPageData | null; marks: Mark[]; on: Set<OverlaySwitch>;
  setOverlays: (on: OverlaySwitch[]) => void; run: (change: () => Promise<unknown>) => Promise<boolean>;
}) {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const [gone, setGone] = useState<string | null>(null);
  const [last, setLast] = useState<{ item: ChartItem; hidden: Hidden } | null>(null);
  const forget = useCallback(() => setLast(null), []);

  useEffect(() => setGone(null), [page]);

  const shownPage = useMemo(() => (!page || gone === null ? page : {
    ...page,
    levels: page.levels.filter((level) => level.id !== gone),
    hiddenLevels: [...page.hiddenLevels, ...page.levels.filter((level) => level.id === gone && level.origin === 'auto')],
    anchoredVwaps: page.anchoredVwaps.filter((anchor) => anchor.id !== gone),
    setup: page.setup && { ...page.setup, events: page.setup.events.filter((event) => !('line' in event) || keyLineId(event.line) !== gone) },
  }), [page, gone]);

  /** The change that hides a mark or a level, and the one that undoes it. */
  async function hideSaved(item: ChartItem, name: string, change: () => Promise<Mark | void>, undo: (made: Mark | void) => Promise<unknown>) {
    let made: Mark | void;
    setGone(item.id);
    if (await run(async () => { made = await change(); })) {
      setLast({ item, hidden: { name, bringBack: () => { setLast(null); void run(() => undo(made)); } } });
    } else {
      setGone(null);
    }
  }

  function hide(item: ChartItem) {
    if (!page) return;
    const { ticker, currency } = page;
    if (item.kind === 'overlay') {
      setOverlays([...on].filter((id) => id !== item.id));
      setLast({ item, hidden: { name: t.overlays[item.id], bringBack: () => {} } });
    } else if (item.kind === 'level') {
      const key = keyLinesOf(page).find(({ line }) => keyLineId(line) === item.id);
      if (key && !key.line.own) {
        const { price } = key.line;
        void hideSaved(item, `${t.keyLines[key.role]} ${formatValue(price, 'perShare', currency)}`,
          () => addMark(ticker, 'hiddenLevel', price), (made) => removeMark(ticker, made!.id));
        return;
      }
      const level = page.levels.find((one) => (key ? one.origin === 'manual' && one.price === key.line.price : one.id === item.id));
      if (!level) return;
      const name = `${levelNames(page.levels).get(level.id)} ${formatValue(level.price, 'perShare', currency)}`;
      const { markId } = level;
      if (markId === undefined) {
        void hideSaved(item, name, () => addMark(ticker, 'hiddenLevel', level.price), (made) => removeMark(ticker, made!.id));
      } else {
        void hideSaved(item, name, () => removeMark(ticker, markId), () => addMark(ticker, 'level', level.price));
      }
    } else {
      const anchor = page.anchoredVwaps.find((one) => one.id === item.id);
      if (!anchor) return;
      // On longer candles the anchor is drawn at the start of its candle. The mark knows the moment that was chosen.
      const start = marks.find((mark) => mark.id === anchor.markId)?.value ?? anchor.anchorT;
      void hideSaved(item, t.customAnchor(formatAnchor(start, lang)), () => removeMark(ticker, anchor.markId), () => addMark(ticker, 'anchor', start));
    }
  }

  // A switch can be turned back on above the chart as well, and then there is nothing to bring back.
  const overlay = last?.item.kind === 'overlay' ? last.item.id : null;
  const lastHidden: Hidden | null = overlay === null ? last?.hidden ?? null : on.has(overlay) ? null : {
    name: last!.hidden.name, bringBack: () => { setLast(null); setOverlays([...on, overlay]); },
  };
  return { shownPage, hide, lastHidden, forget };
}
