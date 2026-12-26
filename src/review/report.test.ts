// @vitest-environment node
import { GeminiError, type Generate } from '@/src/news/gemini';
import { reportPrompt, writeReport } from './report';

const RELEASE = 'Annualized run-rate revenue (ARR) of $6.4 billion as of the end of September, from $3.0 billion at the end of June. We now expect ARR to exceed $7 billion for February.';
const figure = { name: 'ARR', value: '6.4 מיליארד דולר', before: '3.0 מיליארד דולר בסוף יוני', meaning: 'ההכנסות של חודש אחד כפול שנים עשר.', quote: 'run-rate revenue (ARR) of $6.4 billion' };
const good = { whatHappened: 'היעד של ARR נדחה לפברואר.', outlook: 'החברה צופה יותר מ-7 מיליארד דולר בפברואר.', business: '', management: '', concerns: '', keyFigures: [figure] };
const answers = (...list: unknown[]) => { const generate = vi.fn<Generate>(); for (const one of list) generate.mockResolvedValueOnce(one); return generate; };
const write = (generate: Generate) => writeReport(generate, { release: RELEASE }, 'he');

test('a good answer is kept, and an empty part is left out', async () => {
  const generate = answers(good);
  expect(await write(generate)).toEqual({
    whatHappened: good.whatHappened, sections: { outlook: good.outlook },
    keyFigures: [{ name: 'ARR', value: figure.value, before: figure.before, meaning: figure.meaning }],
  });
  expect(generate).toHaveBeenCalledTimes(1);
});

test('a part with an invented figure or in English is left out, without another request', async () => {
  const generate = answers({ ...good, outlook: 'החברה צופה 9 מיליארד דולר.', business: 'Demand was strong everywhere.' });
  expect((await write(generate)).sections).toEqual({});
  expect(generate).toHaveBeenCalledTimes(1);
});

test('a key figure needs its value in words that are in the text', async () => {
  const keyFigures = [{ ...figure, quote: 'ARR of $6.4 billion in October' }, { ...figure, value: '3.0 מיליארד דולר' }, { ...figure, value: 'גבוה' }, { ...figure, before: '2.5 מיליארד דולר' }];
  expect((await write(answers({ ...good, keyFigures }))).keyFigures).toEqual([]);
});

test('an unusable opening asks once more, and then gives up', async () => {
  const bad = { ...good, whatHappened: 'ARR was 12 billion.' };
  expect((await write(answers(bad, good))).whatHappened).toBe(good.whatHappened);
  const generate = answers(bad, bad);
  await expect(write(generate)).rejects.toBeInstanceOf(GeminiError);
  expect(generate).toHaveBeenCalledTimes(2);
});

test('long texts are cut, so that a report has a known price', () => {
  const long = 'x'.repeat(200_000);
  const { input, part } = reportPrompt({ release: long, attachment: long, call: long }, 'en');
  expect(JSON.stringify(input).length).toBeLessThan(121_000);
  expect(part).toBe('review');
});
