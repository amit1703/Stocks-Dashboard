import type {
  IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, PrimitiveHoveredItem, SeriesAttachedParameter, Time,
} from 'lightweight-charts';
import { spreadLabels } from './spreadLabels';

/** name: what the label says before the price. strong: drawn thicker. dashed: a level of the owner. filled: the label is filled, so that it stands out among the others. note: what the label says after the price. */
export interface LevelLine { id: string; name: string; price: number; color: string; strong: boolean; dashed: boolean; filled?: boolean; note?: string; }
interface Placed extends LevelLine { y: number; labelY: number; text: string; }

const LABEL_HEIGHT = 20;
const LABEL_GAP = 3;
const LABEL_PADDING = 7;
const LEADER = 12;   // the way from a label to its line, which slopes when the label had to move

/**
 * Support and resistance: a thin line at the exact price, and a label with its name and price at the left edge, away
 * from the newest candles and from volume by price. The labels of the library stand on the price scale and pile up there.
 */
export class LevelsPrimitive implements ISeriesPrimitive<Time> {
  private attachedTo: SeriesAttachedParameter<Time> | null = null;
  private levels: LevelLine[] = [];
  private look = { background: '', font: '' };
  private labelWidth = 0;
  private hovered: string | null = null;

  /** tolerance: how far from a line, in pixels, a pointer still meets it. */
  constructor(private readonly tolerance: number) {}

  private textOf({ name, price, note }: LevelLine): string {
    return `${name}  ${this.attachedTo?.series.priceFormatter().format(price) ?? price}${note ? ` · ${note}` : ''}`.trim();
  }

  /** The levels on the screen, from top to bottom. */
  private placed(): Placed[] {
    if (!this.attachedTo) return [];
    const { chart, series } = this.attachedTo;
    const room = chart.paneSize(0).height;
    const seen = this.levels
      .map((level) => ({ ...level, y: series.priceToCoordinate(level.price) as number | null }))
      .filter((level): level is LevelLine & { y: number } => level.y !== null && level.y >= 0 && level.y <= room)
      .sort((a, b) => a.y - b.y);
    const places = spreadLabels(seen.map((level) => level.y), LABEL_HEIGHT + LABEL_GAP, room);
    return seen.map((level, i) => ({ ...level, labelY: places[i], text: this.textOf(level) }));
  }

  private readonly lines: IPrimitivePaneRenderer = {
    draw: (target) => target.useBitmapCoordinateSpace(({ context, bitmapSize, horizontalPixelRatio: wide, verticalPixelRatio: tall }) => {
      for (const { id, y, labelY, color, strong, dashed, filled } of this.placed()) {
        const thickness = Math.max(1, Math.round((filled ? 3 : id === this.hovered ? 2.5 : strong ? 2 : 1) * tall));
        const top = Math.round(y * tall) - Math.floor(thickness / 2);
        context.fillStyle = color;
        const moved = Math.abs(labelY - y) >= 1;
        const from = Math.round((this.labelWidth + (moved ? LEADER : 0)) * wide);
        if (moved) {
          context.strokeStyle = color;
          context.lineWidth = thickness;
          context.beginPath();
          context.moveTo(this.labelWidth * wide, labelY * tall);
          context.lineTo(from, y * tall);
          context.stroke();
        }
        const [dash, gap] = dashed ? [Math.round(8 * wide), Math.round(5 * wide)] : [bitmapSize.width, 0];
        for (let x = from; x < bitmapSize.width; x += dash + gap) context.fillRect(x, top, Math.min(dash, bitmapSize.width - x), thickness);
      }
    }),
  };

  private readonly labels: IPrimitivePaneRenderer = {
    draw: (target) => target.useMediaCoordinateSpace(({ context }) => {
      const placed = this.placed();
      context.font = this.look.font;
      context.textBaseline = 'middle';
      for (const { id, text, color, labelY, filled } of placed) {
        const isHovered = filled || id === this.hovered;
        context.strokeStyle = color;
        context.beginPath();
        context.roundRect(0.5, labelY - LABEL_HEIGHT / 2 + 0.5, this.labelWidth - 1, LABEL_HEIGHT - 1, 5);
        context.fillStyle = isHovered ? color : this.look.background;
        context.fill();
        context.lineWidth = 1;
        context.stroke();
        context.fillStyle = isHovered ? this.look.background : color;
        context.fillText(text, LABEL_PADDING, labelY + 1);
      }
    }),
  };

  private readonly views: IPrimitivePaneView[] = [
    { zOrder: () => 'bottom', renderer: () => this.lines },
    { zOrder: () => 'top', renderer: () => this.labels },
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

  /** A candle that lies over a line is met before the line; a label is met before anything. */
  hitTest(x: number, y: number): PrimitiveHoveredItem | null {
    const placed = this.placed();
    const label = x <= this.labelWidth ? placed.find(({ labelY }) => Math.abs(y - labelY) <= LABEL_HEIGHT / 2) : undefined;
    if (label) return { externalId: label.id, zOrder: 'top', cursorStyle: 'pointer' };
    const [nearest] = placed.map((level) => ({ id: level.id, distance: Math.abs(y - level.y) })).sort((a, b) => a.distance - b.distance);
    if (!nearest || nearest.distance > this.tolerance) return null;
    return { externalId: nearest.id, zOrder: 'bottom', distance: nearest.distance, hitTestPriority: 1, cursorStyle: 'pointer' };
  }

  setHovered(id: string | null): void {
    if (id === this.hovered) return;
    this.hovered = id;
    this.attachedTo?.requestUpdate();
  }

  setLevels(levels: LevelLine[], look: { background: string; font: string }): void {
    this.levels = levels;
    this.look = look;
    const ruler = this.attachedTo && document.createElement('canvas').getContext('2d');
    if (ruler) ruler.font = look.font;
    this.labelWidth = 2 * LABEL_PADDING + Math.ceil(Math.max(0, ...levels.map((level) => ruler?.measureText(this.textOf(level)).width ?? 0)));
    this.attachedTo?.requestUpdate();
  }
}
