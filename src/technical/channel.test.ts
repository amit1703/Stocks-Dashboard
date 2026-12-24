import { describe, expect, it } from 'vitest';
import { fromCloses } from '@/fixtures/technical/synthetic';
import { fitChannel } from './channel';

const zigzag = fromCloses([10, 12, 11, 13, 12, 14]);

describe('fitChannel', () => {
  it('fits a straight rise exactly', () => {
    const candles = fromCloses([10, 11, 12, 13, 14, 15]);
    const channel = fitChannel(candles, 6)!;
    expect(channel.to.mid - channel.from.mid).toBeCloseTo(5, 9);
    expect(channel.r2).toBeCloseTo(1, 9);
    expect(channel).toMatchObject({ bars: 6, halfWidth: 0, position: 0.5 });
    expect([channel.from.t, channel.to.t]).toEqual([candles[0].t, candles[5].t]);
  });

  it('has no width on a straight line that rounding makes uneven', () => {
    const channel = fitChannel(fromCloses(Array.from({ length: 120 }, (_, i) => 100 + i * 0.1)), 120)!;
    expect(channel).toMatchObject({ halfWidth: 0, position: 0.5 });
  });

  it('puts the lines two standard deviations from the middle', () => {
    const channel = fitChannel(zigzag, 6)!;
    expect(channel.from.mid).toBeCloseTo(10.4286, 4);
    expect(channel.to.mid).toBeCloseTo(13.5714, 4);
    expect(channel.halfWidth).toBeCloseTo(1.4343, 4);
    expect(channel.r2).toBeCloseTo(0.6914, 4);
    expect(channel.position).toBeCloseTo((14 - (13.5714 - 1.4343)) / 2.8686, 3);
    expect(channel.slopePctPerMonth).toBeCloseTo((0.62857 * 21 / 14) * 100, 2);
  });

  it('uses the last bars only', () => {
    const longer = [...fromCloses([90, 20, 70]), ...zigzag];
    expect(fitChannel(longer, 6)).toEqual(fitChannel(zigzag, 6));
  });

  it('gives none when the fit is poor, the history short or the price flat', () => {
    expect(fitChannel(zigzag, 6, 0.7)).toBeNull();
    expect(fitChannel(zigzag.slice(1), 6)).toBeNull();
    expect(fitChannel(fromCloses(Array(6).fill(0.1)), 6)).toBeNull();
  });
});
