import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BRANCH = 'main';
const GIT_PATIENCE = 60_000;       // milliseconds
const LOCK_LASTS = 15 * 60_000;    // longer than any preparation

/** A step of the preparation that failed. blame: whether it says something about the version, and not about the network. */
class StepFailed extends Error {
  constructor(blame, cause) {
    super('A step failed', { cause });
    this.blame = blame;
  }
}

function isAlive(pid) {
  try { return process.kill(Number(pid), 0); } catch { return false; }
}

/**
 * Updates the site, prepares what changed, starts it and opens the browser. When an update does not work it goes back to
 * the last version that did. It never discards changes that were made in this folder.
 *
 * root: the project folder. say: prints a line for the reader. install, build: throw when they fail.
 * site.status: 'free', 'running' (this site) or 'taken' (another program). site.start: null when the site did not start.
 * Returns what site.start returned, or null when nothing was started.
 */
export async function launch({ root, say, install, build, site }) {
  const at = (...path) => join(root, ...path);
  const git = (...args) => new Promise((resolve, reject) => {
    // A password that is asked for in the middle would look like a site that hangs.
    const options = { cwd: root, timeout: GIT_PATIENCE, maxBuffer: 1 << 28, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } };
    execFile('git', args, options, (error, out) => (error ? reject(error) : resolve(out.trim())));
  });
  const works = (...args) => git(...args).then(() => true, () => false);

  // ---- what is remembered between runs --------------------------------------------------------------
  const readText = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null);
  const remembered = () => {
    try { return JSON.parse(readText(at('.start', 'state.json')) ?? '{}'); } catch { return {}; }
  };
  /** good: the last commit that started. bad: an update that did not. */
  const remember = (news) => writeFileSync(at('.start', 'state.json'), JSON.stringify({ ...remembered(), ...news }));

  // ---- steps ----------------------------------------------------------------------------------------
  async function update() {
    const branch = await git('branch', '--show-current').catch(() => null);
    if (branch !== BRANCH) {
      say('התיקייה לא נמצאת על הגרסה הראשית, אז לא עדכנתי. מפעיל את מה שיש כאן.');
      return;
    }
    say('בודק אם יש עדכון...');
    if (!await works('fetch', '-q', 'origin', BRANCH)) {
      say('לא הצלחתי לבדוק עדכונים. אולי אין אינטרנט. מפעיל את הגרסה שכבר אצלך.');
      return;
    }
    const newest = await git('rev-parse', `origin/${BRANCH}`);
    if (await works('merge-base', '--is-ancestor', newest, 'HEAD')) return;
    if (newest === remembered().bad) {
      say('העדכון האחרון לא עבד, אז אני נשאר על הגרסה הקודמת עד שיגיע תיקון.');
      return;
    }
    const merge = () => works('merge', '-q', '--ff-only', newest);
    let updated = await merge();
    // npm rewrites this file by itself, and that would block every update. The stash keeps what was in it.
    if (!updated && !await works('diff', '--quiet', 'HEAD', '--', 'package-lock.json')
      && await works('stash', 'push', '-q', '-m', 'package-lock.json, set aside by start.command', '--', 'package-lock.json')) {
      updated = await merge();
      if (!updated) await works('stash', 'pop', '-q');
    }
    say(updated
      ? 'הורדתי גרסה חדשה.'
      : 'יש עדכון, אבל יש בתיקייה שינויים שהוא היה דורס. לא נגעתי בהם, ומפעיל את הגרסה שכבר אצלך.');
  }

  /** Changes with everything that the build is made of. Next.js deletes the file that holds it when `npm run dev` runs. */
  async function buildKey() {
    const parts = await Promise.all([git('rev-parse', 'HEAD'), git('status', '--porcelain'), git('diff', 'HEAD')]);
    return createHash('sha256').update(parts.join('\n')).digest('hex');
  }
  const BUILD = at('.next');
  const OLD_BUILD = at('.start', 'previous-build');
  const keyIn = (folder) => readText(join(folder, 'start-key'));

  async function prepare() {
    const packages = createHash('sha256').update(readFileSync(at('package-lock.json'))).update(process.version).digest('hex');
    const installed = at('node_modules', '.start-key');
    if (readText(installed) !== packages) {
      say('מתקין חבילות. זה יכול לקחת דקה או שתיים...');
      await install().catch((error) => { throw new StepFailed(false, error); });
      writeFileSync(installed, packages);
    }
    const key = await buildKey();
    if (keyIn(BUILD) === key) return;
    if (keyIn(OLD_BUILD) === key) {
      rmSync(BUILD, { recursive: true, force: true });
      renameSync(OLD_BUILD, BUILD);
      return;
    }
    if (keyIn(BUILD)) {
      rmSync(OLD_BUILD, { recursive: true, force: true });
      renameSync(BUILD, OLD_BUILD);
      if (existsSync(join(OLD_BUILD, 'cache'))) { // makes the next build faster
        mkdirSync(BUILD);
        renameSync(join(OLD_BUILD, 'cache'), join(BUILD, 'cache'));
      }
    }
    say('מכין את הגרסה. זה יכול לקחת דקה או שתיים, ורק אחרי עדכון...');
    await build().catch((error) => { throw new StepFailed(true, error); });
    writeFileSync(join(BUILD, 'start-key'), key);
  }

  async function bring() {
    await prepare();
    say('מפעיל את האתר...');
    const started = await site.start();
    if (!started) throw new StepFailed(true);
    return started;
  }

  /** Back to the last commit that started, unless something was committed here since. */
  async function goBack() {
    const { good } = remembered();
    if (!good || good === await git('rev-parse', 'HEAD')) return false;
    return await works('merge-base', '--is-ancestor', 'HEAD', `origin/${BRANCH}`)
      && await works('merge-base', '--is-ancestor', good, 'HEAD')
      && await works('reset', '-q', '--keep', good); // --keep refuses to touch a file that was changed here
  }

  async function run() {
    await update();
    let started;
    try {
      started = await bring();
    } catch (error) {
      if (!(error instanceof StepFailed)) throw error;
      const failed = await git('rev-parse', 'HEAD');
      if (!await goBack()) throw error;
      say('הגרסה החדשה לא עלתה. חוזר אל הגרסה הקודמת, שעבדה...');
      started = await bring();
      // Only now is it known that the update was at fault, and not this computer.
      if (error.blame) remember({ bad: failed });
    }
    remember({ good: await git('rev-parse', 'HEAD') });
    return started;
  }

  // ---- the click ------------------------------------------------------------------------------------
  const status = await site.status();
  if (status === 'running') {
    say('האתר כבר פועל, אז רק פתחתי אותו. כדי לקבל עדכון, סגור את החלון שבו הוא פועל ולחץ שוב.');
    site.open();
    return null;
  }
  if (status === 'taken') {
    say('תוכנה אחרת במחשב משתמשת בכתובת של האתר. סגור אותה, או הפעל את המחשב מחדש, ולחץ שוב.');
    return null;
  }
  mkdirSync(at('.start'), { recursive: true });
  const lock = at('.start', 'lock');
  // Left behind by a window that was closed in the middle. The age is for a number that another program has by now.
  if (existsSync(lock) && (!isAlive(readText(lock)) || Date.now() - statSync(lock).mtimeMs > LOCK_LASTS)) rmSync(lock);
  try {
    writeFileSync(lock, String(process.pid), { flag: 'wx' });
  } catch {
    say('האתר כבר בהכנה בחלון אחר. חכה שהדפדפן ייפתח.');
    return null;
  }
  try {
    const started = await run();
    site.open();
    return started;
  } catch (error) {
    say('האתר לא עלה. נסה שוב, ואם זה חוזר, שלח ל-Claude את הקובץ:');
    say(at('.start/log.txt'));
    if (!(error instanceof StepFailed)) say(String(error?.message ?? error));
    return null;
  } finally {
    rmSync(lock, { force: true });
  }
}
