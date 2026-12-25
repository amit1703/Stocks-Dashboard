'use client';

import { useState, type FormEvent, type JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { Level, Mark, TechnicalPageData } from '@/src/technical/types';
import { emptySides, LEVEL_COLORS, levelNames } from './levelNames';
import { addMark, removeMark } from './technicalApi';
import { formatBarDate } from './time';
import { useMarkChange } from './useMarkChange';

const PILL = 'cursor-pointer rounded-[10px] border border-line px-3 py-1 text-sm hover:border-faint disabled:cursor-default disabled:opacity-60';

/** Every level, highest first, with the price among them, and what the owner can do about each. */
export function LevelsList({ page, marks, onChanged }: {
  page: TechnicalPageData; marks: Mark[]; onChanged: () => void;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const { busy, failed, run } = useMarkChange(onChanged);
  const [price, setPrice] = useState('');
  const { ticker, currency, levels, readout: { close } } = page;
  const names = levelNames(levels);
  const hidden = marks.filter((m) => m.kind === 'hiddenLevel').sort((a, b) => b.value - a.value);
  const money = (value: number) => formatValue(value, 'perShare', currency);
  // The touches are days, on every timeframe.
  const day = (at: number) => formatBarDate(at, '1d', lang);

  const lastTouch = (level: Level) => day(Math.max(...level.touches.map((p) => p.t)));

  const rows: (Level | null)[] = [...levels].sort((a, b) => b.price - a.price);
  const under = rows.findIndex((level) => level!.price < close);
  rows.splice(under < 0 ? rows.length : under, 0, null);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await run(() => addMark(ticker, 'level', Number(price)))) setPrice('');
  }

  const cell = 'py-2.5 ps-3 text-right whitespace-nowrap';
  return (
    <div>
      <table className="w-full text-sm">
        <thead className="border-b border-panel-border text-muted">
          <tr>
            <th scope="col" className="py-2 text-start font-medium">{t.level}</th>
            <th scope="col" className={`${cell} font-medium`}>{t.fromPrice}</th>
            <th scope="col" className={`${cell} font-medium`}>{t.touches}</th>
            <th scope="col" className={`${cell} hidden font-medium sm:table-cell`}>{t.lastTouch}</th>
            <th scope="col"><span className="sr-only">{t.actions}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-panel-border">
          {rows.map((level) => (level === null ? (
            <tr key="price" data-testid="price-row" className="font-semibold">
              <th scope="row" className="py-2.5 text-start font-semibold"><Ltr>{money(close)}</Ltr></th>
              <td colSpan={4} className="py-2.5 ps-3 text-end font-normal text-muted">{t.priceNow}</td>
            </tr>
          ) : (
            <tr key={level.id} data-testid="level-row">
              <th scope="row" className="py-2.5 text-start font-medium whitespace-nowrap">
                <Ltr><span style={{ color: LEVEL_COLORS[level.kind] }}>{names.get(level.id)}</span> {money(level.price)}</Ltr>
                {level.origin === 'manual' && <span className="font-normal text-muted"> {t.yours}</span>}
                {level.weak && <span className="block text-xs font-normal text-muted sm:inline sm:text-sm"> {t.weak}</span>}
              </th>
              <td className={cell}><Ltr>{formatChange(level.price / close - 1, 'pct')}</Ltr></td>
              <td
                className={cell}
                title={level.touches.length > 0 ? t.levelDetails(level.touches.map((p) => day(p.t)).join(' · '), level.score.toFixed(1)) : undefined}
              >
                {level.touches.length}
                {level.touches.length > 0 && <span className="block text-xs text-muted sm:hidden">{lastTouch(level)}</span>}
              </td>
              <td className={`${cell} hidden text-muted sm:table-cell`}>{level.touches.length > 0 ? lastTouch(level) : '—'}</td>
              <td className="py-1.5 ps-3 text-end">
                {level.origin === 'auto' ? (
                  <button type="button" className={PILL} disabled={busy} aria-label={t.hideLevel(money(level.price))}
                    onClick={() => run(() => addMark(ticker, 'hiddenLevel', level.price))}>{t.hide}</button>
                ) : level.markId !== undefined && (
                  <button type="button" className={PILL} disabled={busy} aria-label={t.removeLevel(money(level.price))}
                    onClick={() => run(() => removeMark(ticker, level.markId!))}>{t.remove}</button>
                )}
              </td>
            </tr>
          )))}
        </tbody>
      </table>
      {emptySides(page).map(({ side, atExtreme }) => <p key={side} className="mt-3 text-sm text-muted">{t.noLevelOn(side, atExtreme)}</p>)}

      <form onSubmit={add} className="mt-5 flex flex-wrap items-center gap-2">
        <input
          type="number" min="0.01" step="any" required dir="ltr" inputMode="decimal"
          aria-label={t.levelPrice} placeholder={t.levelPrice} value={price} onChange={(event) => setPrice(event.target.value)}
          className="w-52 rounded-[10px] border border-line bg-transparent px-3.5 py-1.5 text-sm placeholder:text-muted hover:border-faint focus:border-faint focus:outline-none rtl:placeholder:text-right"
        />
        <button type="submit" disabled={busy} className={`${PILL} px-4 py-1.5`}>{t.addLevel}</button>
      </form>
      {failed && <p role="alert" className="mt-2 text-sm text-warn">{t.changeFailed}</p>}

      {hidden.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm text-muted">{t.hiddenLevels}</h3>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {hidden.map((mark) => (
              <li key={mark.id} className="flex items-center gap-3">
                <Ltr>{money(mark.value)}</Ltr>
                <button type="button" className={PILL} disabled={busy} aria-label={t.restoreLevel(money(mark.value))}
                  onClick={() => run(() => removeMark(ticker, mark.id))}>{t.restore}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
