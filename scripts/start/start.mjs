// Run by start.command: updates, prepares and starts the site, and stays open while it runs.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, lstatSync, openSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './launch.mjs';
import { BACKUPS, listBackups } from './restore.mjs';
import { ADDRESS, PORT, siteStatus } from './status.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const isMac = process.platform === 'darwin';
const START_PATIENCE = 60_000; // milliseconds
const say = (line) => console.log(line);

// Opened only when something is written, because a second click must not empty the log of the site that runs.
let log;
const logFile = () => (log ??= openSync(join(root, '.start', 'log.txt'), 'w'));
const child = (command, args) => spawn(command, args, { cwd: root, stdio: ['ignore', logFile(), logFile()] });
const run = (command, args) => new Promise((resolve, reject) => {
  child(command, args)
    .on('error', reject)
    .on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args[0]} ended with ${code}`))));
});

async function install() {
  await run('npm', ['install', '--no-save', '--no-audit', '--no-fund']); // --no-save leaves package-lock.json as it is
  // The database driver is compiled for one version of Node, and npm does not notice that Node was updated.
  const opens = ['-e', "new (require('better-sqlite3'))(':memory:')"];
  await run(process.execPath, opens).catch(async () => {
    await run('npm', ['rebuild', 'better-sqlite3']);
    await run(process.execPath, opens);
  });
}

const NEXT = join('node_modules', 'next', 'dist', 'bin', 'next');
const build = () => run(process.execPath, [NEXT, 'build']);

/** The process of the site, once its home page answers. */
async function start() {
  const server = child(process.execPath, [NEXT, 'start', '-H', '0.0.0.0', '-p', String(PORT)]);
  const isGone = () => server.exitCode !== null || server.signalCode !== null;
  for (const until = Date.now() + START_PATIENCE; Date.now() < until && !isGone();) {
    if (await siteStatus() === 'running' && await fetch(ADDRESS).then((r) => r.ok, () => false)) return server;
    await new Promise((resolve) => { setTimeout(resolve, 300); });
  }
  if (!isGone()) {
    const gone = new Promise((resolve) => { server.once('exit', resolve); });
    server.kill('SIGKILL');
    await gone;
  }
  return null;
}

const open = () => {
  if (isMac) spawn('open', [ADDRESS], { stdio: 'ignore' });
};

/** The address of this computer in the home network. On a Mac en0 is the Wi-Fi; a VPN has addresses of its own. */
function phoneAddress() {
  const found = Object.entries(networkInterfaces())
    .filter(([name]) => /^(en|eth|wl)/.test(name))
    .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
    .flatMap(([, addresses]) => addresses)
    .find(({ family, internal, address }) => family === 'IPv4' && !internal && !address.startsWith('169.254.'));
  return found && `http://${found.address}:${PORT}`;
}

/** Puts a link to start.command on the desktop, once: a reader who removed it does not want it back. */
function putOnDesktop() {
  const done = join(root, '.start', 'on-desktop');
  const link = join(homedir(), 'Desktop', 'הדשבורד שלי.command');
  if (!isMac || existsSync(done)) return;
  try {
    if (!lstatSync(link, { throwIfNoEntry: false })) symlinkSync(join(root, 'start.command'), link);
    writeFileSync(done, '');
    say('שמתי על שולחן העבודה קובץ בשם "הדשבורד שלי". מהפעם הבאה מספיק ללחוץ עליו פעמיים.');
  } catch {
    say('לא הצלחתי לשים קיצור על שולחן העבודה. אפשר תמיד ללחוץ פעמיים על start.command בתיקיית הפרויקט.');
  }
}

if (isMac) execFileSync('clear', { stdio: 'inherit' });
const server = await launch({ root, say, install, build, site: { status: siteStatus, start, open } });
if (server) {
  putOnDesktop();
  const phone = phoneAddress();
  const [backup] = listBackups();
  say('\nהאתר פועל. הכתובת במחשב הזה:');
  say(ADDRESS);
  if (phone) say(`\nבטלפון, באותה רשת Wi-Fi:\n${phone}`);
  if (backup) say(`\nהגיבוי האחרון נמצא כאן:\n${join(BACKUPS, backup)}`);
  say('\nהשאר את החלון הזה פתוח. סגירה שלו עוצרת את האתר.');

  let asked = false;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => {
      asked = true;
      server.kill('SIGTERM');
    });
  }
  server.on('exit', () => {
    say(asked ? '\nהאתר נעצר.' : '\nהאתר נעצר מעצמו. לחץ שוב על הקיצור כדי להפעיל אותו. הפרטים:\n' + join(root, '.start', 'log.txt'));
    process.exit(asked ? 0 : 1);
  });
} else {
  process.exitCode = await siteStatus() === 'running' ? 0 : 1;
}
