import { addMark, fetchTechnicalPage, removeMark, UnknownTickerError } from './technicalApi';

const answer = (response: Response) => {
  const fetch = vi.fn(async (..._args: [string, RequestInit?]) => response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

test('asks for the timeframe and the settings', async () => {
  const fetch = answer(Response.json({}));
  await fetchTechnicalPage('NVDA', '4h', { pivotStrength: 8, channelBars: 60 });
  expect(fetch.mock.calls[0][0]).toBe('/api/technical/NVDA?tf=4h&strength=8&channel=60');
});

test('tells an unknown ticker from a source that does not answer', async () => {
  const settings = { pivotStrength: 5, channelBars: 120 } as const;
  answer(Response.json({}, { status: 404 }));
  await expect(fetchTechnicalPage('ZZZZ', '1d', settings)).rejects.toBeInstanceOf(UnknownTickerError);
  answer(Response.json({}, { status: 503 }));
  await expect(fetchTechnicalPage('NVDA', '1d', settings)).rejects.not.toBeInstanceOf(UnknownTickerError);
});

test('adds a mark, and removes one, which answers without a body', async () => {
  const add = answer(Response.json({ id: 1 }));
  await addMark('NVDA', 'level', 200);
  expect(add.mock.calls[0]).toEqual(['/api/technical/NVDA/marks', expect.objectContaining({ method: 'POST', body: '{"kind":"level","value":200}' })]);
  const remove = answer(new Response(null, { status: 204 }));
  await removeMark('NVDA', 7);
  expect(remove).toHaveBeenCalledWith('/api/technical/NVDA/marks?id=7', { method: 'DELETE' });
});
