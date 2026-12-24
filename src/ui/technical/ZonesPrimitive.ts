import type { IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, SeriesAttachedParameter, Time } from 'lightweight-charts';

export interface Zone { low: number; high: number; color: string; }

/** Bands across the whole width of the price pane, behind the candles. The library has lines but no bands. */
export class ZonesPrimitive implements ISeriesPrimitive<Time> {
  private attachedTo: SeriesAttachedParameter<Time> | null = null;
  private zones: Zone[] = [];

  private readonly renderer: IPrimitivePaneRenderer = {
    draw: (target) => target.useBitmapCoordinateSpace(({ context, bitmapSize, verticalPixelRatio }) => {
      for (const { low, high, color } of this.zones) {
        const top = this.attachedTo?.series.priceToCoordinate(high) ?? null;
        const bottom = this.attachedTo?.series.priceToCoordinate(low) ?? null;
        if (top === null || bottom === null) continue;
        context.fillStyle = color;
        context.fillRect(0, top * verticalPixelRatio, bitmapSize.width, Math.max(1, (bottom - top) * verticalPixelRatio));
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

  setZones(zones: Zone[]): void {
    this.zones = zones;
    this.attachedTo?.requestUpdate();
  }
}
