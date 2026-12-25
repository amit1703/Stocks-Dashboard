import type { IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, SeriesAttachedParameter, Time, UTCTimestamp } from 'lightweight-charts';

/** price: of the end of the candle that the mark stands beside. side: on which side of it. */
export interface SetupFlag { time: number; price: number; side: 'above' | 'below'; text: string; }
export interface SetupDrawing {
  /** Between the line of the setup and the touch furthest from it, from the first touch on. */
  zones: { from: number; top: number; bottom: number }[];
  touches: { time: number; price: number; side: 'above' | 'below' }[];
  flags: SetupFlag[];
  /** The way from one price to another, such as a rise over three months. */
  path: { from: { time: number; price: number }; to: { time: number; price: number } } | null;
}

export const NOTHING: SetupDrawing = { zones: [], touches: [], flags: [], path: null };

const RADIUS = 9;
const STEM = 26;     // from a candle to the text about it
const HEIGHT = 26;
const PADDING = 10;
const EDGE = 4;
const TOP = 34;      // free for the figures of the lines, which stand over the chart while a pointer is on it

/** What stands out in the chart, marked on the candles themselves: numbered touches, and in words what happened where. */
export class SetupPrimitive implements ISeriesPrimitive<Time> {
  private attachedTo: SeriesAttachedParameter<Time> | null = null;
  private drawing = NOTHING;
  private look = { color: '', ink: '', fontFamily: '' };

  private x(time: number): number | null {
    return this.attachedTo?.chart.timeScale().timeToCoordinate(time as UTCTimestamp) ?? null;
  }

  private y(price: number): number | null {
    return this.attachedTo?.series.priceToCoordinate(price) ?? null;
  }

  private readonly behind: IPrimitivePaneRenderer = {
    draw: (target) => target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      context.fillStyle = `${this.look.color}24`;
      for (const { from, top, bottom } of this.drawing.zones) {
        const [x, high, low] = [this.x(from), this.y(top), this.y(bottom)];
        if (high === null || low === null) continue;
        const left = Math.max(0, x ?? 0);
        context.fillRect(left, high, mediaSize.width - left, Math.max(low - high, 1));
      }
      const { path } = this.drawing;
      const ends = path && [this.x(path.from.time), this.y(path.from.price), this.x(path.to.time), this.y(path.to.price)];
      if (!ends || ends.some((value) => value === null)) return;
      const [x1, y1, x2, y2] = ends as number[];
      context.strokeStyle = this.look.color;
      context.lineWidth = 3;
      context.setLineDash([8, 6]);
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
      context.setLineDash([]);
    }),
  };

  private readonly infront: IPrimitivePaneRenderer = {
    draw: (target) => target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const { color, ink, fontFamily } = this.look;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = `700 11px ${fontFamily}`;
      this.drawing.touches.forEach(({ time, price, side }, i) => {
        const [x, y] = [this.x(time), this.y(price)];
        if (x === null || y === null) return;
        const middle = y + (side === 'above' ? -1 : 1) * (RADIUS + 5);
        context.beginPath();
        context.arc(x, middle, RADIUS, 0, 2 * Math.PI);
        context.fillStyle = color;
        context.fill();
        context.fillStyle = ink;
        context.fillText(String(i + 1), x, middle + 0.5);
      });

      context.font = `600 13px ${fontFamily}`;
      for (const { time, price, side, text } of this.drawing.flags) {
        const [x, y] = [this.x(time), this.y(price)];
        if (x === null || y === null) continue;
        const direction = side === 'above' ? -1 : 1;
        const width = context.measureText(text).width + 2 * PADDING;
        const left = Math.min(Math.max(x - width / 2, EDGE), mediaSize.width - width - EDGE);
        const middle = Math.min(Math.max(y + direction * (STEM + HEIGHT / 2), HEIGHT / 2 + TOP), mediaSize.height - HEIGHT / 2 - EDGE);
        context.strokeStyle = color;
        context.fillStyle = color;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x, middle);
        context.lineTo(x, y + direction * 6);
        context.stroke();
        // The point of an arrow, at the candle.
        context.beginPath();
        context.moveTo(x, y + direction * 3);
        context.lineTo(x - 5, y + direction * 11);
        context.lineTo(x + 5, y + direction * 11);
        context.fill();
        context.beginPath();
        context.roundRect(left, middle - HEIGHT / 2, width, HEIGHT, HEIGHT / 2);
        context.fill();
        context.fillStyle = ink;
        context.fillText(text, left + width / 2, middle + 1);
      }
    }),
  };

  private readonly views: IPrimitivePaneView[] = [
    { zOrder: () => 'bottom', renderer: () => this.behind },
    { zOrder: () => 'top', renderer: () => this.infront },
  ];

  attached(parameter: SeriesAttachedParameter<Time>): void {
    this.attachedTo = parameter;
  }

  detached(): void {
    this.attachedTo = null;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.views;
  }

  setDrawing(drawing: SetupDrawing, look: { color: string; ink: string; fontFamily: string }): void {
    this.drawing = drawing;
    this.look = look;
    this.attachedTo?.requestUpdate();
  }
}
