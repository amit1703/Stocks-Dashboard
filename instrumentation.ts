/** Runs once when the dashboard starts, also before any page is opened. */
export async function register() {
  // The import has to stand inside this condition. Next.js also builds this file for a runtime without Node, and leaves
  // the import out there only in this form; after an early return it does not, and then every page of `npm run dev` fails.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { watchBackups } = await import('./src/server/backup');
    const { watchChannels } = await import('./src/server/voices');
    watchBackups();
    watchChannels();
  }
}
