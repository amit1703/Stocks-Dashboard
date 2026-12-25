/** Runs once when the dashboard starts, also before any page is opened. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { watchChannels } = await import('./src/server/voices');
  watchChannels();
}
