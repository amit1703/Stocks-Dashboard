import { z } from 'zod';
import type { Lang } from '@/src/i18n/lang';
import { GeminiError, type Generate, type Prompt } from '@/src/news/gemini';
import { outlookOf, type Outlook } from './outlook';
import type { Level, Opinion, Readout, TechnicalPageData, TrendLine } from './types';

export const OPINION_VERSION = 3; // raise it when the prompt changes, to write the opinions again

const BARS_IN_MONTH = 21;

/** Everything the model gets: figures computed from daily candles, never the candles themselves. */
export interface OpinionInput {
  ticker: string; name: string;
  asOf: string; // the session of the last bar, as 2026-12-24
  sessionComplete: boolean;
  outlook: Outlook; // what the page already says about the chart, by fixed rules
  readout: Readout;
  levels: { kind: Level['kind']; price: number; touches: number; lastTouch: string }[]; // lastTouch: 'none' for a level without touches
  trendLines: { kind: TrendLine['kind']; valueNow: number; touches: number; slopePctPerMonth: number }[];
  channel: { months: number; slopePctPerMonth: number; r2: number; position: number } | null;
}

const dayOf = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);

function rounded<T>(value: T): T {
  if (typeof value === 'number') return (Math.round(value * 100) / 100) as T;
  if (Array.isArray(value)) return value.map(rounded) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, rounded(v)])) as T;
  return value;
}

/** Takes a '1d' page: the other timeframes have no trend lines and no channel. */
export function opinionInput({ ticker, name, asOf, readout, levels, trendLines, channel }: TechnicalPageData): OpinionInput {
  return rounded({
    ticker, name, asOf: dayOf(asOf.t), sessionComplete: asOf.complete, outlook: outlookOf(readout), readout,
    levels: levels.filter(({ weak }) => !weak).map(({ kind, price, touches }) => ({
      kind, price, touches: touches.length, lastTouch: touches.length > 0 ? dayOf(Math.max(...touches.map(({ t }) => t))) : 'none',
    })),
    trendLines: trendLines.map(({ kind, valueNow, touches, slopePctPerMonth }) => ({ kind, valueNow, touches, slopePctPerMonth })),
    channel: channel && {
      months: channel.bars / BARS_IN_MONTH, slopePctPerMonth: channel.slopePctPerMonth, r2: channel.r2, position: channel.position,
    },
  });
}

const SYSTEM = 'You read the technical state of one US stock for its owner, who is learning technical analysis. '
  + 'You get figures computed from daily candles; you get no chart and no news. Use only these figures and never invent a number. '
  + 'The page already describes the chart in outlook, which follows fixed rules. Take it as given: do not repeat it, do not contradict it, and give no verdict of your own. '
  + 'Say only what would change this picture: which one to three things in the figures, such as a close beyond a level or an average, or a turn in volume, '
  + 'would make it better or worse, and what each would mean. Do not tell the reader to buy, sell or hold, and give no price target. '
  + 'Write two or three plain sentences. If sessionComplete is false, say the day is not finished. ';
const WRITE_IN: Record<Lang, string> = {
  en: 'Write in English.',
  // Hebrew runs right to left, and Latin words inside it make a sentence hard to follow.
  he: 'Write in natural Hebrew, without a single Latin letter. Call the stock המניה, never by its ticker or name. '
    + 'Use these names: ema9 is ממוצע 9 ימים, ema21 is ממוצע 21 ימים, sma200d is ממוצע 200 יום, sma200w is ממוצע 200 שבועות, '
    + 'cci is מדד המומנטום, relVolume is נפח המסחר ביחס לממוצע, a VWAP is המחיר הממוצע ששולם מאז with the date in Hebrew, channel is תעלה. '
    + 'Translate every other word of the input too, such as sideways, overbought and neutral.',
};

const text = z.string().trim().min(1);
const answerSchema = z.object({ watchFor: text });
const properties = { watchFor: { type: 'string', description: 'What would change this picture' } };

export function opinionPrompt(input: OpinionInput, lang: Lang): Prompt {
  const { avwaps, ...readout } = input.readout;
  return {
    part: 'opinion', system: SYSTEM + WRITE_IN[lang],
    input: {
      ...input,
      readout: {
        ...readout,
        // pctAway of a level is the level against the close, but here it is the close against the VWAP, so the model gets a clearer name.
        avwaps: avwaps.map(({ anchorT, pctAway }) => ({ anchorDate: dayOf(anchorT), closePctFromVwap: pctAway })),
      },
    },
    schema: { type: 'object', required: Object.keys(properties), properties },
  };
}

/**
 * Asks the model once, and once more when a Hebrew answer has Latin letters in it. Throws GeminiError, whose message can
 * be shown to the reader.
 */
export async function writeOpinion(generate: Generate, input: OpinionInput, lang: Lang, model: string, now: Date): Promise<Opinion> {
  const prompt = opinionPrompt(input, lang);
  const answer = answerSchema.safeParse(await generate(prompt));
  if (!answer.success) throw new GeminiError('Gemini gave no usable answer.', { cause: answer.error });
  let { watchFor } = answer.data;
  if (lang === 'he' && /[A-Za-z]/.test(watchFor)) {
    const system = `${prompt.system} An earlier answer had Latin letters in it. Write every word in Hebrew letters.`;
    // The first answer is still a good one, so a second that fails does not take it away.
    const second = answerSchema.safeParse(await generate({ ...prompt, system }).catch(() => null));
    if (second.success) ({ watchFor } = second.data);
  }
  return { watchFor, lang, model, asOfT: Date.parse(input.asOf) / 1000, createdAt: now.toISOString() };
}
