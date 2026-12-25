'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { CHECKS, type Check, type CheckResult, type Strength } from '@/src/strength/strength';
import type { GroupId } from './groups';

const CHARTS_OF: Record<Check, GroupId> = { growth: 'growth', margin: 'profitability', cashFlow: 'cash', debt: 'balance' };
const LOOKS: Record<CheckResult, { mark: string; color: string }> = {
  passed: { mark: '✓', color: 'text-pos' },
  failed: { mark: '✕', color: 'text-neg' },
  missing: { mark: '–', color: 'text-muted' },
  notApplicable: { mark: '–', color: 'text-muted' },
};

/** The fixed rules of the strong companies, for one stock. The only place on the page that judges the results. */
export function StrengthChecks({ strength }: { strength: Strength }): JSX.Element {
  const messages = useMessages();
  const t = messages.checks;
  const { checks, concerns, obstacles } = strength;
  const made = CHECKS.filter((id) => checks[id] === 'passed' || checks[id] === 'failed');
  const isOutdated = obstacles.some(({ kind }) => kind === 'outdated');
  return (
    <section aria-labelledby="checks-title">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <h2 id="checks-title" className="text-xs text-muted">{t.title}</h2>
        {!isOutdated && made.length > 0 && (
          <span className="text-sm font-medium">{t.passed(made.filter((id) => checks[id] === 'passed').length, made.length)}</span>
        )}
      </div>
      {isOutdated ? <p className="text-muted">{t.outdated}</p> : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {CHECKS.map((id) => {
            const { mark, color } = LOOKS[checks[id]];
            return (
              <a key={id} href={`#${CHARTS_OF[id]}`} data-testid={`check-${id}`} className="group block min-w-0">
                <span className="flex items-baseline gap-x-2">
                  <span aria-hidden="true" className={`font-semibold ${color}`}>{mark}</span>
                  <span className="text-lg font-medium group-hover:underline">{t.names[id]}</span>
                  <span className={`text-sm ${color}`}>{t.results[checks[id]]}</span>
                </span>
                <span className="mt-0.5 block text-sm text-muted">{t.reason(id, strength)}</span>
              </a>
            );
          })}
        </div>
      )}
      {concerns.length > 0 && <p className="mt-4 text-sm text-muted">{messages.strong.watch(concerns)}</p>}
    </section>
  );
}
