// @vitest-environment node
import { geminiClient } from './gemini';

const prompt = { part: 'summary' as const, system: 'Summarize.', input: { stories: [] }, schema: { type: 'object' } };
const answer = (text: string, finishReason = 'STOP') => Response.json({
  candidates: [{ content: { role: 'model', parts: [{ text: 'thinking', thought: true }, { text }] }, finishReason }],
  usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
});
const client = (send: () => Promise<Response>) => {
  const mock = vi.fn((...args: Parameters<typeof fetch>) => { void args; return send(); });
  return { mock, generate: geminiClient('secret', undefined, mock) };
};

test('sends the key in a header, never in the address, and returns the JSON answer', async () => {
  const { mock, generate } = client(async () => answer('{"a":1}'));
  expect(await generate(prompt)).toEqual({ a: 1 });
  const [url, init] = mock.mock.calls[0];
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  expect(init!.headers).toMatchObject({ 'x-goog-api-key': 'secret' });
  expect(JSON.parse(init!.body as string)).toMatchObject({ generationConfig: { responseMimeType: 'application/json', responseJsonSchema: { type: 'object' } } });
});

// The first body is what Google answered to a wrong key on December 24, 2026, shortened.
test.each([
  [400, '{"error":{"code":400,"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}', /GEMINI_API_KEY/],
  [403, '{}', /GEMINI_API_KEY/], [404, '{}', /GEMINI_MODEL/], [402, '{}', /credit/], [429, 'Your prepayment credits are depleted.', /credit/], [429, '{}', /limit/], [503, '', /reached/], [400, '{}', /usable/],
])('explains status %i', async (status, body, message) => {
  await expect(client(async () => new Response(body, { status })).generate(prompt)).rejects.toThrow(message);
});

test('an answer that was cut off, blocked or is not JSON is not used', async () => {
  for (const response of [answer('{"a":1}', 'MAX_TOKENS'), answer('not json'), Response.json({ promptFeedback: { blockReason: 'SAFETY' } })]) {
    await expect(client(async () => response).generate(prompt)).rejects.toThrow('no usable answer');
  }
});

test('without a network it says so', async () => {
  await expect(client(async () => { throw new TypeError('fetch failed'); }).generate(prompt)).rejects.toThrow('could not be reached');
});

test('a video is sent by its address, before the text, at a low resolution', async () => {
  const { mock, generate } = client(async () => answer('{}'));
  await generate({ ...prompt, video: 'https://www.youtube.com/watch?v=abc' });
  const { contents, generationConfig } = JSON.parse(mock.mock.calls[0][1]!.body as string);
  expect(contents[0].parts).toEqual([{ fileData: { fileUri: 'https://www.youtube.com/watch?v=abc' }, videoMetadata: { fps: 0.2 } }, { text: '{"stories":[]}' }]);
  expect(generationConfig.mediaResolution).toBe('MEDIA_RESOLUTION_LOW');
});
