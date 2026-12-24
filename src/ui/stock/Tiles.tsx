'use client';

import type { JSX } from 'react';
import type { Period, Tile } from '@/src/contract/types';

// Placeholder: workstream D replaces the body. The signature is final.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function Tiles(props: { tiles: Tile[]; periods: Period[]; currency: string }): JSX.Element {
  return <div className="rounded border border-dashed border-panel-border p-3 text-muted">Headline tiles</div>;
}
