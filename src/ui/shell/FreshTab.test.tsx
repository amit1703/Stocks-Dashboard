// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { FreshTab } from './FreshTab';

let path = '/';
vi.mock('next/navigation', () => ({ usePathname: () => path }));
afterEach(() => { vi.unstubAllGlobals(); path = '/'; });

const answer = (body: unknown) => vi.fn(async () => Response.json(body));
const settle = () => act(async () => { await new Promise((done) => setTimeout(done)); });

test('leaves the tab alone while the same run of the site answers', async () => {
  vi.stubGlobal('fetch', answer(5));
  const refresh = vi.fn();
  render(<FreshTab started={5} refresh={refresh} />);
  await settle();
  window.dispatchEvent(new Event('focus'));
  await settle();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(refresh).not.toHaveBeenCalled();
});

test.each(['focus', 'another screen'])('refreshes the tab after the site was started again: %s', async (how) => {
  vi.stubGlobal('fetch', answer(5));
  const refresh = vi.fn();
  const { rerender } = render(<FreshTab started={5} refresh={refresh} />);
  await settle();
  vi.stubGlobal('fetch', answer(6));
  if (how === 'focus') window.dispatchEvent(new Event('focus'));
  else { path = '/watchlist'; rerender(<FreshTab started={5} refresh={refresh} />); }
  await settle();
  expect(refresh).toHaveBeenCalledTimes(1);
});

test('does nothing while the site is stopped', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
  const refresh = vi.fn();
  render(<FreshTab started={5} refresh={refresh} />);
  await settle();
  expect(refresh).not.toHaveBeenCalled();
});
