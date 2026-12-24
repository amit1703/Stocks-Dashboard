import type { JSX } from 'react';
import type { LineId } from '@/src/technical/types';

export type OverlayId = LineId | 'anchoredVwap' | 'levels' | 'trendLines' | 'channel' | 'volume';

/** The explanation of an overlay. A stub that shows nothing, until Task 13 of the Technical screen plan. */
export const OverlayHelp: (props: { id: OverlayId }) => JSX.Element | null = () => null;
