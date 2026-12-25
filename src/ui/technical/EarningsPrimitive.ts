import type {
  IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, PrimitiveHoveredItem, SeriesAttachedParameter, Time, UTCTimestamp,
} from 'lightweight-charts';

export const EARNINGS_ID = 'earnings';

export interface EarningsMark { time: number; low: number; }

const RADIUS = 8;
const GAP = 5;   // between the candle and its mark

/** A small round "E" under each candle on whose day the company reported its results. */
export class EarningsPrimitive implements ISeriesPrimitive<Time> {
  private attachedTo: SeriesAttachedParameter<Time> | null = null;
  private marks: EarningsMark[] = [];
  private look = { color: '', background: '', fontFamily: '' };

  /** tolerance: how far from a mark, in pixels, a pointer still meets it. */
  constructor(private readonly tolerance: number) {}

  /** The middles of the marks on the screen. A mark stays inside the pane when its candle is at the bottom. */
  private placed(): { x: number; y: number }[] {
    if (!this.attachedTo) return [];
    const { chart, series } = this.attachedTo;
    const { width, height } = chart.paneSize(0);
    return this.marks.flatMap(({ time, low }) => {
      const x = chart.timeScale().timeToCoordinate(time as UTCTimestamp) as number | null;
      const y = series.priceToCoordinate(low) as number | null;
      if (x === null || y === null || x < -RADIUS || x > width + RADIUS) return [];
      return [{ x, y: Math.min(y + GAP + RADIUS, height - RADIUS - 1) }];
    });
  }

  private readonly renderer: IPrimitivePaneRenderer = {
    draw: (target) => target.useMediaCoordinateSpace(({ context }) => {
      const { color, background, fontFamily } = this.look;
      context.font = `700 10px ${fontFamily}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.lineWidth = 1.5;
      context.strokeStyle = color;
      for (const { x, y } of this.placed()) {
        context.beginPath();
        context.arc(x, y, RADIUS, 0, 2 * Math.PI);
        context.fillStyle = background;
        context.fill();
        context.stroke();
        context.fillStyle = color;
        context.fillText('E', x, y + 0.5);
      }
    }),
  };
  private readonly views: IPrimitivePaneView[] = [{ zOrder: () => 'top', renderer: () => this.renderer }];

  attached(parameter: SeriesAttachedParameter<Time>): void {
    this.attachedTo = parameter;
  }

  detached(): void {
    this.attachedTo = null;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.views;
  }

  hitTest(x: number, y: number): PrimitiveHoveredItem | null {
    const isHit = this.placed().some((mark) => Math.hypot(mark.x - x, mark.y - y) <= RADIUS + this.tolerance / 2);
    return isHit ? { externalId: EARNINGS_ID, zOrder: 'top', cursorStyle: 'pointer' } : null;
  }

  setMarks(marks: EarningsMark[], look: { color: string; background: string; fontFamily: string }): void {
    this.marks = marks;
    this.look = look;
    this.attachedTo?.requestUpdate();
  }
}
