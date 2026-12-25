// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './launch.mjs';

// Real git repositories. Only npm, Next.js and the browser are replaced: the site "runs" what was built from app.txt.
let dir: string, mac: string, cloud: string;
let said: string[], did: string[];
let status: 'free' | 'running' | 'taken';

const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
const read = (name: string) => readFileSync(join(mac, name), 'utf8');

function publish(files: Record<string, string>) {
  for (const [name, text] of Object.entries(files)) writeFileSync(join(cloud, name), text);
  git(cloud, 'add', '-A');
  git(cloud, 'commit', '-qm', 'change');
  git(cloud, 'push', '-q', 'origin', 'main');
}

function click() {
  said = [];
  did = [];
  return launch({
    root: mac,
    say: (line: string) => said.push(line),
    install: async () => {
      did.push('install');
      if (read('package-lock.json').includes('unreachable')) throw new Error('npm');
      mkdirSync(join(mac, 'node_modules'), { recursive: true });
    },
    build: async () => {
      did.push('build');
      if (read('app.txt').includes('no-build')) throw new Error('build');
      mkdirSync(join(mac, '.next'), { recursive: true });
      writeFileSync(join(mac, '.next', 'BUILD_ID'), read('app.txt'));
    },
    site: {
      status: async () => status,
      start: async () => (read('.next/BUILD_ID').includes('no-start') ? null : { version: read('.next/BUILD_ID') }),
      open: () => did.push('open'),
    },
  });
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'launch-'));
  [mac, cloud] = [join(dir, 'mac'), join(dir, 'cloud')];
  status = 'free';
  git(dir, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  git(dir, 'clone', '-q', 'origin.git', 'cloud');
  git(cloud, 'checkout', '-q', '-B', 'main');
  publish({ 'app.txt': 'one', 'other.txt': '', 'package-lock.json': '1', '.gitignore': '/.next/\n/.start/\n/node_modules\n' });
  git(dir, 'clone', '-q', 'origin.git', 'mac');
});
afterEach(() => { rmSync(dir, { recursive: true }); });

test('the first time installs, builds, starts and opens the browser; the next time only starts and opens', async () => {
  expect(await click()).toEqual({ version: 'one' });
  expect(did).toEqual(['install', 'build', 'open']);
  expect(await click()).toEqual({ version: 'one' });
  expect(did).toEqual(['open']);
});

test('an update is fetched and built, and packages are installed only when they changed', async () => {
  await click();
  publish({ 'app.txt': 'two' });
  expect(await click()).toEqual({ version: 'two' });
  expect(did).toEqual(['build', 'open']);
  publish({ 'package-lock.json': '2' });
  await click();
  expect(did).toEqual(['install', 'build', 'open']);
});

test('a site that already runs is only opened', async () => {
  status = 'running';
  publish({ 'app.txt': 'two' });
  expect(await click()).toBeNull();
  expect(did).toEqual(['open']);
  expect(read('app.txt')).toBe('one');
});

test('an address that another program uses is explained', async () => {
  status = 'taken';
  expect(await click()).toBeNull();
  expect(did).toEqual([]);
  expect(said.join()).toContain('תוכנה אחרת');
});

test('without a connection the version that is here starts', async () => {
  await click();
  rmSync(join(dir, 'origin.git'), { recursive: true });
  expect(await click()).toEqual({ version: 'one' });
  expect(said.join()).toContain('אינטרנט');
});

test('local changes that block the update are kept, and the site starts with them', async () => {
  await click();
  writeFileSync(join(mac, 'app.txt'), 'mine');
  publish({ 'app.txt': 'two' });
  expect(await click()).toEqual({ version: 'mine' });
  expect(said.join()).toContain('שינויים');
  expect(read('app.txt')).toBe('mine');
});

test('a local change elsewhere is kept and does not block the update', async () => {
  writeFileSync(join(mac, 'other.txt'), 'mine');
  publish({ 'app.txt': 'two' });
  expect(await click()).toEqual({ version: 'two' });
  expect(read('other.txt')).toBe('mine');
});

test('a package-lock.json that npm rewrote does not block updates, and is set aside', async () => {
  await click();
  writeFileSync(join(mac, 'package-lock.json'), 'rewritten');
  publish({ 'app.txt': 'two', 'package-lock.json': '2' });
  expect(await click()).toEqual({ version: 'two' });
  expect(git(mac, 'show', 'stash@{0}:package-lock.json')).toBe('rewritten');
});

test.each(['no-build', 'no-start'])('an update with %s goes back to the version that worked, until a newer one arrives', async (text) => {
  await click();
  writeFileSync(join(mac, 'other.txt'), 'mine');
  await click();
  publish({ 'app.txt': text });
  expect(await click()).toEqual({ version: 'one' });
  expect(did).toEqual(['build', 'open']); // the older build was kept, and is not made again
  expect(said.join()).toContain('הגרסה הקודמת');
  expect(read('other.txt')).toBe('mine');

  expect(await click()).toEqual({ version: 'one' }); // the same update is not tried again
  expect(did).toEqual(['open']);
  publish({ 'app.txt': 'three' });
  expect(await click()).toEqual({ version: 'three' });
});

test('an update whose packages could not be downloaded is tried again the next time', async () => {
  await click();
  publish({ 'app.txt': 'two', 'package-lock.json': 'unreachable' });
  expect(await click()).toEqual({ version: 'one' });
  await click();
  expect(did).toContain('install');
  expect(said.join()).toContain('הגרסה הקודמת');
});

test('when no version starts, says so and where the details are, and does not blame the update', async () => {
  publish({ 'app.txt': 'no-start' });
  expect(await click()).toBeNull();
  expect(said.join('\n')).toContain('.start/log.txt');
  expect(did).not.toContain('open');
});

test('work that was committed on this computer is never undone', async () => {
  await click();
  writeFileSync(join(mac, 'app.txt'), 'no-start');
  git(mac, 'commit', '-qam', 'mine');
  const head = git(mac, 'rev-parse', 'HEAD');
  expect(await click()).toBeNull();
  expect(git(mac, 'rev-parse', 'HEAD')).toBe(head);
});

test('a second click while the first one is still preparing does nothing', async () => {
  const [first, second] = await Promise.all([click(), click()]);
  expect([first, second].filter(Boolean)).toHaveLength(1);
  expect(existsSync(join(mac, '.start', 'lock'))).toBe(false);
});

test('a window that was closed in the middle does not block the next click', async () => {
  const { pid } = spawnSync(process.execPath, ['-e', '']); // ran, and is gone
  mkdirSync(join(mac, '.start'));
  writeFileSync(join(mac, '.start', 'lock'), String(pid));
  expect(await click()).toEqual({ version: 'one' });
});
