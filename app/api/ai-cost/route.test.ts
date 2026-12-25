// @vitest-environment node
import { openDb } from '@/src/store/db';
import { liveDeps } from '@/src/server/live';
import { startVoices } from '@/src/server/voices';
import { GET, PUT } from './route';

vi.mock('@/src/server/voices', () => ({ startVoices: vi.fn(() => ({ done: Promise.resolve() })) }));

beforeEach(() => {
  vi.stubEnv('DATA_MODE', '');
  (globalThis as { __liveDeps?: unknown }).__liveDeps = { db: openDb(':memory:'), now: () => new Date() };
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); delete (globalThis as { __liveDeps?: unknown }).__liveDeps; });

const put = (body: unknown) => PUT(new Request('http://localhost/api/ai-cost', { method: 'PUT', body: JSON.stringify(body) }));

test('the limit is kept, and a higher one resumes the videos', async () => {
  expect(liveDeps().db).toBeDefined();
  expect(await (await put({ limit: 40.5 })).json()).toMatchObject({ limit: 40.5, spent: 0 });
  expect(await (await GET()).json()).toMatchObject({ limit: 40.5 });
  expect(startVoices).toHaveBeenCalledTimes(1);
  await put({ limit: 10 });
  expect(startVoices).toHaveBeenCalledTimes(1);
});

test.each([[{}], [{ limit: '5' }], [{ limit: -1 }], [{ limit: 1e9 }], [null]])('%j is not a limit', async (body) => {
  expect((await put(body)).status).toBe(400);
  expect(await (await GET()).json()).toMatchObject({ limit: 25 });
});
