import type { JSX } from 'react';
import type { Piece } from '@/src/ui/home/today';

/** The largest words of a page say what happened. They are light, so that their size alone carries them. */
export const TITLE = 'text-[31px] leading-[1.16] font-light tracking-[-0.015em] text-balance sm:text-[40px]';

/** A small title over a part of a page: it names the part and leaves the size to what is in it. */
export const LABEL = 'text-[13px] font-semibold tracking-[0.05em] text-muted';

const TONES = { up: 'font-medium text-pos', down: 'font-medium text-neg', mixed: 'font-medium text-warn', name: 'font-medium text-text', setup: 'font-medium text-setup' };

/** A sentence in pieces. Only what went up or down, a name, or what stands out in a chart is marked in it. */
export const Sentence = ({ pieces }: { pieces: Piece[] }): JSX.Element => (
  <>{pieces.map(({ text, tone }, i) => (tone ? <bdi key={i} className={TONES[tone]}>{text}</bdi> : text))}</>
);
