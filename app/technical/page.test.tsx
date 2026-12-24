import { render, screen } from '@testing-library/react';
import { sampleRows } from '@/fixtures/technical/samplePage';
import TechnicalPage from './page';

vi.mock('@/src/i18n/server', () => ({ getLang: async () => 'en' }));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test('the list says that its companies and prices are samples', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(sampleRows)));
  render(await TechnicalPage());
  expect(screen.getByRole('heading', { name: 'Technical', level: 1 })).toBeInTheDocument();
  expect(screen.getByText(/sample companies and prices, not real ones/)).toBeInTheDocument();
  expect(await screen.findByText('NVDA')).toBeInTheDocument();
});

test('live data has no notice about samples', async () => {
  vi.stubEnv('DATA_MODE', 'live');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(sampleRows)));
  render(await TechnicalPage());
  expect(await screen.findByText('NVDA')).toBeInTheDocument();
  expect(screen.queryByText(/sample companies/)).not.toBeInTheDocument();
});
