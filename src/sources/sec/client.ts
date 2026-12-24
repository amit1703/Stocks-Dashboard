export class SecRequestError extends Error {
  constructor(url: string, readonly status: number) {
    super(`${url} answered ${status}`);
    this.name = 'SecRequestError';
  }
}

const MIN_INTERVAL_MS = 110; // the SEC allows 10 requests per second
let nextSlot = 0;

/** GET a JSON file from the SEC, identified by SEC_CONTACT and spaced to stay under its rate limit. */
export async function fetchSecJson(url: string): Promise<unknown> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + MIN_INTERVAL_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));

  const response = await fetch(url, {
    headers: { 'User-Agent': process.env.SEC_CONTACT || 'stocks-dashboard-dev admin@localhost' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new SecRequestError(url, response.status);
  return response.json();
}
