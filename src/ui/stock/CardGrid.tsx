'use client';

import { useEffect, useState, type JSX } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { cardTitle } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { chartAnchor, type Range, type View } from '@/src/ui/shell/paths';
import { LABEL } from '@/src/ui/shell/type';
import { ChartCard } from './ChartCard';
import { chartGroups, type GroupId } from './groups';
import { NotReportedList } from './NotReportedList';

// Folded charts keep their width, because Recharts complains about a chart that has no size.
const FOLDED = 'max-lg:invisible max-lg:absolute max-lg:inset-x-0 max-lg:h-0 max-lg:overflow-hidden';

/** The charts under the questions they answer. Side by side on a wide screen. On a narrow one a group opens with one chart, and the rest are one press away. */
export function CardGrid({ page, view, range }: { page: CompanyPageData; view: View; range: Range }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { cards } = page[view];
  const [open, setOpen] = useState<ReadonlySet<GroupId>>(new Set());
  const [target, setTarget] = useState<string | null>(null);

  // An address or a tile can lead to a chart that is folded away. Open its group first, then go to it.
  useEffect(() => {
    const follow = () => {
      const anchor = window.location.hash.slice(1);
      const group = chartGroups(cards).find(({ rest }) => rest.some((card) => chartAnchor(card.id) === anchor));
      if (!group) return;
      setOpen((current) => new Set(current).add(group.id));
      setTarget(anchor);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [cards]);
  useEffect(() => {
    if (!target) return;
    document.getElementById(target)?.scrollIntoView();
    setTarget(null);
  }, [target]);

  function toggle(id: GroupId) {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  const source = cards.find((card) => card.status === 'ok' || card.status === 'partial')?.sourceLabel;
  return (
    <div className="space-y-16">
      {chartGroups(cards).map(({ id, lead, rest }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 lg:scroll-mt-36">
          <h2 id={`${id}-title`} className={`mb-4 ${LABEL}`}>{t.groups[id]}</h2>
          <div id={`${id}-charts`} className="relative grid gap-x-14 gap-y-12 lg:grid-cols-2">
            {/* With an odd number of charts the first takes the whole row, so that the others still stand in pairs. */}
            <ChartCard card={lead} page={page} view={view} range={range} className={rest.length % 2 === 0 ? 'lg:col-span-2' : ''} />
            {rest.map((card) => (
              <ChartCard key={card.id} card={card} page={page} view={view} range={range} className={open.has(id) ? '' : FOLDED} />
            ))}
          </div>
          {rest.length > 0 && (
            <button
              type="button" aria-expanded={open.has(id)} aria-controls={`${id}-charts`} onClick={() => toggle(id)}
              className="mt-6 min-h-11 w-full cursor-pointer rounded-2xl bg-panel px-5 py-2.5 text-start text-sm hover:bg-panel-border lg:hidden"
            >
              {open.has(id) ? t.fewerCharts : t.moreCharts(rest.map((card) => cardTitle(card.id, lang)))}
            </button>
          )}
        </section>
      ))}
      <div className="space-y-4">
        {/* One with a note is left out by the dashboard, for a reason that the page gives at its top. */}
        <NotReportedList cards={cards.filter((c) => c.status === 'notReported' && !c.note)} />
        {source && <p className="text-xs text-muted">{t.source(translateNote(source, lang))}</p>}
      </div>
    </div>
  );
}
