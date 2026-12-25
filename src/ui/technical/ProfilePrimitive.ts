import type {
  IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, PrimitiveHoveredItem, SeriesAttachedParameter, Time,
} from 'lightweight-charts';
import type { Candle } from '@/src/technical/types';
import { volumeProfile, type ProfileRow } from './volumeProfile';

const WIDTH = 0.2;   // of the pane, for the row with the most volume

export const PROFILE_ID = 'volumeProfile';

/** Volume by price for the candles on the screen, as bars from the right edge of the price pane, behind the candles. */
export class ProfilePrimitive implements ISeriesPrimitive<Time> {
  private attachedTo: SeriesAttachedParameter<Time> | null = null;
  private candles: Candle[] = [];
  private colors = { up: '', down: '' };
  private computed: { view: string; rows: ProfileRow[] } = { view: '', rows: [] };

  /** The library draws on every movement of the pointer, so the rows are kept until other candles are on the screen. */
  private rows(): ProfileRow[] {
    const range = this.attachedTo?.chart.timeScale().getVisibleLogicalRange();
    if (!range || this.candles.length === 0) return [];
    const [first, last] = [Math.max(0, Math.ceil(range.from)), Math.floor(range.to)];
    const view = `${first}:${last}`;
    if (this.computed.view !== view) {
      this.computed = { view, rows: last < first ? [] : volumeProfile(this.candles.slice(first, last + 1)) };
    }
    return this.computed.rows;
  }

  private readonly renderer: IPrimitivePaneRenderer = {
    draw: (target) => target.useBitmapCoordinateSpace(({ context, bitmapSize, verticalPixelRatio }) => {
      const rows = this.rows();
      const most = Math.max(0, ...rows.map((row) => row.volume));
      if (most === 0) return;
      for (const { low, high, volume, up } of rows) {
        const top = this.attachedTo?.series.priceToCoordinate(high) ?? null;
        const bottom = this.attachedTo?.series.priceToCoordinate(low) ?? null;
        if (top === null || bottom === null) continue;
        const widthOf = (part: number) => Math.round((part / most) * bitmapSize.width * WIDTH);
        const y = Math.round(top * verticalPixelRatio);
        const room = Math.round(bottom * verticalPixelRatio) - y;
        const height = Math.max(1, room > 2 ? room - 1 : room);   // a pixel between the rows, where there is one to spare
        // Rising volume lies next to the price scale, and the rest continues from it.
        const [all, rising] = [widthOf(volume), widthOf(up)];
        context.fillStyle = this.colors.up;
        context.fillRect(bitmapSize.width - rising, y, rising, height);
        context.fillStyle = this.colors.down;
        context.fillRect(bitmapSize.width - all, y, all - rising, height);
      }
    }),
  };
  private readonly views: IPrimitivePaneView[] = [{ zOrder: () => 'bottom', renderer: () => this.renderer }];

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
    const price = this.attachedTo?.series.coordinateToPrice(y) ?? null;
    if (!this.attachedTo || price === null) return null;
    const rows = this.rows();
    const row = rows.find(({ low, high }) => price >= low && price <= high);
    const { width } = this.attachedTo.chart.paneSize(0);
    if (!row || width - x > (row.volume / Math.max(...rows.map(({ volume }) => volume))) * width * WIDTH) return null;
    return { externalId: PROFILE_ID, zOrder: 'bottom', cursorStyle: 'pointer' };
  }

  /** No candles: nothing is drawn. */
  setCandles(candles: Candle[], colors: { up: string; down: string }): void {
    this.candles = candles;
    this.colors = colors;
    this.computed = { view: '', rows: [] };
    this.attachedTo?.requestUpdate();
  }
}
