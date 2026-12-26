import { z } from 'zod';
import { formatChange, formatValue } from '@/src/contract/format';
import type { CardId, Unit } from '@/src/contract/ids';
import type { CompanyPageData, Period, Series } from '@/src/contract/types';
import { stripIsolates } from '@/src/i18n/bidi';
import { calendarLabel, metricLabel, periodLabel } from '@/src/i18n/labels';
import type { Lang } from '@/src/i18n/lang';
import { MESSAGES } from '@/src/i18n/messages';
import { translateNote } from '@/src/i18n/notes';
import { GeminiError, type Generate, type Prompt } from '@/src/news/gemini';
import { getOverride } from '@/src/store/overrides';
import { assessStrength, CHECKS } from '@/src/strength/strength';
import { REVIEW_SECTIONS, type Review, type ReviewSection } from './types';

export const REVIEW_VERSION = 3; // raise it when the prompt changes, to write the reviews again

const HISTORY = 8; // periods the model sees
// Not valuation: it moves with the price every day, and a review stays until there are new results.
const CARDS: Record<ReviewSection, CardId[]> = {
  growth: ['revenue', 'revenueGrowth', 'backlog'],
  profitability: ['margins', 'earnings'],
  cash: ['freeCashFlow', 'capex', 'rnd', 'sbc'],
  balance: ['cashDebt', 'shares', 'inventory'],
};

interface Figure { name: string; history: string[]; changeFromYearAgo?: string; changeFromPreviousQuarter?: string }

/**
 * Everything the model gets: figures of the page, already written in the language of the answer. The company has no name
 * here, so that the model does not add what it knows about it.
 */
export interface ReviewInput {
  latest: string;          // 'Q3 FY27 (Aug–Oct 2026)'
  periods: string[];       // of every history, oldest first
  figures: Partial<Record<ReviewSection, Figure[]>>;
  /** The results of the fixed checks, as the page shows them. Left out when the figures are too old to be checked. */
  checks?: { name: string; result: string; reason: string }[];
  notes: string[];
}

const SCALES_HE: Record<string, string> = { T: ' טריליון', B: ' מיליארד', M: ' מיליון', K: ' אלף' };
const currencyHe = (code: string) => (code === 'USD' ? 'דולר' : new Intl.DisplayNames('he', { type: 'currency' }).of(code) ?? code);

function valueText(value: number | null, unit: Unit, currency: string, lang: Lang): string {
  if (value === null) return lang === 'he' ? 'חסר' : 'missing';
  if (lang === 'en') return formatValue(value, unit, currency);
  const text = formatValue(value, unit).replace(/[TBMK]$/, (scale) => SCALES_HE[scale]);
  return unit === 'currency' || unit === 'perShare' ? `${text} ${currencyHe(currency)}` : text;
}
const changeText = (change: number, unit: Series['changeUnit'], lang: Lang) =>
  formatChange(change, unit).replace(' pp', lang === 'he' ? ' נקודות אחוז' : ' percentage points');

function figureOf(series: Series, currency: string, lang: Lang): Figure | null {
  const points = series.points.slice(-HISTORY);
  // A split that the figures are not adjusted for looks like a real change.
  if (points.every((p) => p.value === null) || points.some((p) => p.flags?.includes('possibleSplit'))) return null;
  const { yoy, qoq } = points.at(-1)!;
  return {
    name: metricLabel(series.metric, lang),
    history: points.map((p) => valueText(p.value, series.unit, currency, lang)),
    ...(yoy !== null && { changeFromYearAgo: changeText(yoy, series.changeUnit, lang) }),
    ...(qoq !== null && { changeFromPreviousQuarter: changeText(qoq, series.changeUnit, lang) }),
  };
}

const viewOf = (page: CompanyPageData) => (page.quarterly.periods.length > 0 ? page.quarterly : page.annual);
const latestOf = (page: CompanyPageData): Period | undefined => viewOf(page).periods.at(-1);

function checksOf(page: CompanyPageData, lang: Lang, now: Date): ReviewInput['checks'] {
  const strength = assessStrength(page, now);
  if (!strength || strength.obstacles.some(({ kind }) => kind === 'outdated')) return undefined;
  const { names, results, reason } = MESSAGES[lang].checks;
  return CHECKS.map((id) => ({ name: names[id], result: results[strength.checks[id]], reason: stripIsolates(reason(id, strength)) }));
}

/** Quarters, or years for a company without them. Null for a company without results. */
export function reviewInput(page: CompanyPageData, lang: Lang, now: Date): ReviewInput | null {
  const { company } = page;
  const { cards, periods } = viewOf(page);
  const latest = latestOf(page);
  const seen = new Set<string>(); // revenue growth is on two cards
  const figures: ReviewInput['figures'] = {};
  for (const section of REVIEW_SECTIONS) {
    const list = CARDS[section].flatMap((id) => cards.find((card) => card.id === id)?.series ?? []).flatMap((series) => {
      if (seen.has(series.metric)) return [];
      seen.add(series.metric);
      return figureOf(series, company.currency, lang) ?? [];
    });
    if (list.length > 0) figures[section] = list;
  }
  if (!latest || Object.keys(figures).length === 0) return null;
  const checks = checksOf(page, lang, now);
  return {
    latest: `${periodLabel(latest.label, lang)} (${calendarLabel(latest.calendarLabel, lang)})`,
    periods: periods.slice(-HISTORY).map(({ label }) => periodLabel(label, lang)),
    figures,
    ...(checks && { checks }),
    notes: (getOverride(company.ticker).notes ?? []).map((note) => stripIsolates(translateNote(note, lang))),
  };
}

const SYSTEM = `You explain the financial reports of one US-listed company to a private investor who is learning to read them.
The input is JSON: figures from the company's reports, oldest period first, with the changes already calculated. You get no news and no share price.
- Say what the figures show and how they fit together, in plain words. Explain a professional term in a few words when you use one.
- Use only these figures. Copy each figure exactly as it is written in the input, with its unit, and never calculate, round or estimate one. Write every other number in words.
- Do not give reasons, products, events or comparisons with other companies that are not in the input. A missing figure is not a bad sign.
- Do not tell the reader to buy, sell or hold, do not say whether the stock is cheap or expensive, and do not predict.
- checks, when given, are the results of fixed rules that the reader already sees above your text. Explain what in the figures is behind them. Never contradict them, do not repeat their list, and give no rating of your own, such as calling the results strong, mixed or weak.
- Every field is one to three short sentences with at most three figures.`;
const WRITE_IN: Record<Lang, string> = {
  en: 'Write in English. Call it the company.',
  // Hebrew runs right to left, and Latin words inside it make a sentence hard to follow.
  he: 'Write in natural, simple Hebrew, without a single Latin letter. Call the company החברה, never by a name. '
    + 'Use the Hebrew names of the figures and periods as they are in the input.',
};

const DESCRIPTIONS: Record<ReviewSection, string> = {
  growth: 'How fast revenue grows, and whether growth is speeding up or slowing down',
  profitability: 'How much of the revenue is left as profit, and where margins are heading',
  cash: 'How much cash the business makes, and what it spends on investment, research and shares for employees',
  balance: 'Cash against debt, the number of shares, and inventory when there is one',
};
const field = (description: string) => ({ type: 'string', description });

export function reviewPrompt(input: ReviewInput, lang: Lang): Prompt {
  const properties = {
    summary: field(input.checks ? 'What in the figures explains the results of the checks as a whole, in one or two sentences' : 'What the figures show as a whole, in one or two sentences'),
    ...Object.fromEntries(REVIEW_SECTIONS.filter((id) => input.figures[id]).map((id) => [id, field(DESCRIPTIONS[id])])),
    watchFor: field('What in these figures is worth checking in the next report'),
  };
  return { part: 'review', system: `${SYSTEM}\n${WRITE_IN[lang]}`, input, schema: { type: 'object', required: Object.keys(properties), properties } };
}

/** The figures of a text in one form: '$1,200.50' is 1200.5, and '75.0%' and '75 percent' are both 75%. */
const figuresIn = (text: string): string[] => [...text.replace(/(?<=\d),(?=\d{3}(?!\d))/g, '')
  .matchAll(/(\d+(?:\.\d+)?)(\s*%|\s+percent\b|\s+אחוז(?:ים)?(?![א-ת]))?/g)]
  .map(([, number, percent]) => `${Number(number)}${percent ? '%' : ''}`);

const answerSchema = z.record(z.string(), z.string());

/**
 * Asks the model once, and once more when a part has a figure that is not in the input, or Latin letters inside
 * Hebrew. A part whose figures are wrong both times is left out. Throws GeminiError, whose message can be shown.
 */
export async function writeReview(generate: Generate, input: ReviewInput, lang: Lang): Promise<Pick<Review, 'summary' | 'sections' | 'watchFor'>> {
  const prompt = reviewPrompt(input, lang);
  const known = new Set(figuresIn(JSON.stringify(input)));
  const fields = (prompt.schema as { required: string[] }).required;
  const isTrue = (text: string) => figuresIn(text).every((figure) => known.has(figure));
  const isClean = (text: string) => isTrue(text) && !(lang === 'he' && /[A-Za-z]/.test(text));
  const read = (value: unknown) => {
    const answer = answerSchema.safeParse(value);
    return answer.success ? Object.fromEntries(Object.entries(answer.data).map(([id, text]) => [id, text.trim()])) : null;
  };

  const first = read(await generate(prompt));
  if (!first) throw new GeminiError('Gemini gave no usable answer.');
  const answers = [first];
  if (fields.some((id) => !first[id] || !isClean(first[id]))) {
    const system = `${prompt.system}\nAn earlier answer broke these rules. Check that every figure stands in the input exactly as you write it${lang === 'he' ? ', and that every word is in Hebrew letters' : ''}.`;
    // The good parts of the first answer stay, also when the second fails.
    const second = read(await generate({ ...prompt, system }).catch(() => null));
    if (second) answers.push(second);
  }
  const best = (id: string) => {
    const texts = answers.flatMap((answer) => answer[id] || []);
    return texts.find(isClean) ?? texts.find(isTrue) ?? null;
  };
  const summary = best('summary');
  if (!summary) throw new GeminiError('Gemini gave no usable answer.');
  return {
    summary, watchFor: best('watchFor'),
    sections: Object.fromEntries(REVIEW_SECTIONS.filter((id) => input.figures[id]).flatMap((id) => {
      const text = best(id);
      return text ? [[id, text]] : [];
    })),
  };
}

export const reviewedPeriod = (page: CompanyPageData): string => latestOf(page)?.label ?? '';
