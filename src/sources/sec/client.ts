export class SecRequestError extends Error {
  constructor(url: string, readonly status: number) {
    super(`${url} answered ${status}`);
    this.name = 'SecRequestError';
  }
}

/** By name, not by class: the development server loads this module more than once, and each copy has its own class. */
export const isSecNotFound = (error: unknown) =>
  error instanceof Error && error.name === 'SecRequestError' && (error as SecRequestError).status === 404;

const MIN_INTERVAL_MS = 110; // the SEC allows 10 requests per second
let nextSlot = 0;

/** GET from the SEC, identified by SEC_CONTACT and spaced to stay under its rate limit. */
async function fetchSec(url: string): Promise<Response> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + MIN_INTERVAL_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));

  const response = await fetch(url, {
    headers: { 'User-Agent': process.env.SEC_CONTACT || 'stocks-dashboard-dev admin@localhost' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new SecRequestError(url, response.status);
  return response;
}

export const fetchSecJson = async (url: string): Promise<unknown> => (await fetchSec(url)).json();
/** A page of a filing. */
export const fetchSecText = async (url: string): Promise<string> => (await fetchSec(url)).text();
