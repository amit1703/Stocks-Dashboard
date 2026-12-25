export const PORT = 3000;
export const ADDRESS = `http://localhost:${PORT}`;
const PATIENCE = 20_000; // milliseconds; `npm run dev` prepares the answer only when it is asked

/** What is at the address of the site: 'free', 'running' (this site) or 'taken' (another program). */
export async function siteStatus() {
  try {
    const answer = await fetch(`${ADDRESS}/api/started`, { signal: AbortSignal.timeout(PATIENCE) });
    return typeof await answer.json() === 'number' ? 'running' : 'taken';
  } catch (error) {
    // "localhost" can stand for two addresses, and then the refusals come together, without a code on the outside.
    const reasons = [error.cause, ...(error.cause?.errors ?? [])];
    return reasons.some((reason) => reason?.code === 'ECONNREFUSED') ? 'free' : 'taken';
  }
}
