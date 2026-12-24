'use client';

import type { JSX } from 'react';
import type { CompanyPageData } from '@/src/contract/types';

// Placeholder: workstream D replaces the body. The signature is final.
export function CardGrid(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  props: { page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4 },
): JSX.Element {
  return <div className="rounded border border-dashed border-panel-border p-3 text-muted">Chart cards</div>;
}
