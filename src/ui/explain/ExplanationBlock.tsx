'use client';

import type { JSX } from 'react';
import type { Explanation } from '@/src/explain';

// Placeholder: workstream E replaces the body. The signature is final.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ExplanationBlock(props: { explanation: Explanation }): JSX.Element {
  return <div className="rounded border border-dashed border-panel-border p-3 text-muted">Explanation</div>;
}
