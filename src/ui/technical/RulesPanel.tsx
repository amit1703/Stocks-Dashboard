'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { CHANNEL_BARS, PIVOT_STRENGTHS, type TechSettings } from '@/src/technical/types';
import { Segmented } from '@/src/ui/shell/ViewControls';

export function RulesPanel({ settings, onChange }: {
  settings: TechSettings; onChange: (settings: TechSettings) => void;
}): JSX.Element {
  const t = useMessages().technical.chart;
  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-3 text-lg font-medium">{t.sensitivity}</h3>
        <Segmented
          label={t.sensitivity} value={settings.pivotStrength}
          options={PIVOT_STRENGTHS.map((value) => ({ value, label: t.sensitivities[value] }))}
          onChange={(pivotStrength) => onChange({ ...settings, pivotStrength })}
        />
        <p className="mt-3 max-w-[65ch] text-sm text-muted">{t.sensitivityNote}</p>
      </div>
      <div>
        <h3 className="mb-3 text-lg font-medium">{t.channelLength}</h3>
        <Segmented
          label={t.channelLength} value={settings.channelBars}
          options={CHANNEL_BARS.map((value) => ({ value, label: t.channelLengths[value] }))}
          onChange={(channelBars) => onChange({ ...settings, channelBars })}
        />
        <p className="mt-3 max-w-[65ch] text-sm text-muted">{t.channelNote}</p>
      </div>
    </div>
  );
}
