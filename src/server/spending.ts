import { costOf, isPriced, type Tokens } from '@/src/ai/prices';
import { DEFAULT_LIMIT, SHEKELS_PER_DOLLAR, type SpendingPage } from '@/src/ai/spending';
import { DEFAULT_MODEL, SpendingLimitError, type Meter, type Prompt } from '@/src/news/gemini';
import { listSpending, recordSpending } from '@/src/store/aiSpending';
import type { Database } from '@/src/store/db';
import { getNewsState, setNewsState } from '@/src/store/news';
import { isFixtureMode, liveDeps, type LiveDeps } from './live';

type Deps = Pick<LiveDeps, 'db' | 'now'>;

const LIMIT = 'ai:limit';
const SINCE = 'ai:since';     // when the counting started: what was spent before it is not known
const STOPPED = 'ai:stopped'; // the last request that did not fit in what was left

/** What a request may cost, before it is sent. The length of a video is not known, so each counts as one of about an hour. */
const VIDEO: Tokens = { input: 150_000, audio: 100_000, output: 8_000 };
const guess = ({ system, input, video }: Prompt): Tokens =>
  (video ? VIDEO : { input: (system.length + JSON.stringify(input).length) / 3, audio: 0, output: 4_000 });

// On globalThis, because the timer and the pages are separate bundles of the server and have one limit.
const shared = globalThis as { __aiRunning?: WeakMap<Database, number> };
const running = (shared.__aiRunning ??= new WeakMap()); // dollars kept for requests that were not answered yet

/** Months by the clock of the computer, like the reader's own. */
const monthOf = (now: Date) => new Date(now.getFullYear(), now.getMonth(), 1);

export const limitOf = (db: Database): number => getNewsState<number>(db, LIMIT) ?? DEFAULT_LIMIT;

const spentOf = ({ db, now }: Deps) => listSpending(db, monthOf(now())).reduce((sum, { dollars }) => sum + dollars, 0) * SHEKELS_PER_DOLLAR;

function countFrom({ db, now }: Deps): string {
  const since = getNewsState<string>(db, SINCE);
  if (since) return since;
  setNewsState(db, SINCE, now().toISOString());
  return now().toISOString();
}

/** Whether nothing is sent any more: the limit was spent, or a request did not fit in what was left of it. Another limit or a new month ends this. */
function isReached(deps: Deps): boolean {
  const { db, now } = deps;
  const limit = limitOf(db);
  const stopped = getNewsState<{ at: string; limit: number }>(db, STOPPED);
  return spentOf(deps) >= limit || (stopped !== null && stopped.limit === limit && Date.parse(stopped.at) >= monthOf(now()).getTime());
}

/** Counts what each request costs, and holds back one that could pass the limit of the month. */
export const meterOf = (deps: Deps, model: string): Meter => (prompt) => {
  const { db, now } = deps;
  countFrom(deps);
  const expected = costOf(model, guess(prompt));
  const limit = limitOf(db);
  const kept = running.get(db) ?? 0;
  if (isReached(deps)) throw new SpendingLimitError();
  const left = limit - spentOf(deps);
  if ((kept + expected) * SHEKELS_PER_DOLLAR > left) {
    // When only the running requests stand in the way, there may be room again after them.
    if (expected * SHEKELS_PER_DOLLAR > left) setNewsState(db, STOPPED, { at: now().toISOString(), limit });
    throw new SpendingLimitError();
  }
  running.set(db, kept + expected);
  return (used) => {
    running.set(db, Math.max(0, (running.get(db) ?? 0) - expected));
    if (used) recordSpending(db, prompt.part, used === 'unknown' ? expected : costOf(model, used), now());
  };
};

const SAMPLE: SpendingPage = {
  spent: 7.4, limit: DEFAULT_LIMIT, reached: false, since: '2026-12-25T18:00:00.000Z',
  parts: [{ part: 'videos', spent: 5.9 }, { part: 'headlines', spent: 0.9 }, { part: 'summary', spent: 0.5 }, { part: 'review', spent: 0.1 }],
};

export const currentModel = (): string => process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

export function readSpending(given?: Deps, model = currentModel()): SpendingPage {
  if (!given && isFixtureMode()) return SAMPLE;
  const deps = given ?? liveDeps();
  const { db, now } = deps;
  const since = countFrom(deps);
  const month = monthOf(now());
  return {
    spent: spentOf(deps), limit: limitOf(db), reached: isReached(deps),
    parts: listSpending(db, month).map(({ part, dollars }) => ({ part, spent: dollars * SHEKELS_PER_DOLLAR })),
    since: Date.parse(since) >= month.getTime() ? since : null,
    ...(!isPriced(model) && { unpriced: model }),
  };
}

/** In shekels a month. */
export function changeLimit(limit: number, given?: Deps): void {
  if (!given && isFixtureMode()) return;
  setNewsState((given ?? liveDeps()).db, LIMIT, limit);
}
