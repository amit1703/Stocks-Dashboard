// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwind from '@tailwindcss/postcss';
import postcss from 'postcss';

test('the styles do not depend on data/, or every stored price would rebuild the site under `npm run dev`', async () => {
  const from = resolve('app/globals.css');
  const { messages } = await postcss([tailwind()]).process(readFileSync(from, 'utf8'), { from });
  const folders = messages.filter((m) => m.type === 'dir-dependency').map((m) => m.dir as string);
  expect(folders).toEqual(expect.arrayContaining([resolve('app'), resolve('src')]));
  expect(folders.filter((dir) => resolve('data').startsWith(dir))).toEqual([]);
});
