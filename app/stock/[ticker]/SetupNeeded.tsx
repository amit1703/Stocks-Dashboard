import type { JSX } from 'react';

export function SetupNeeded(): JSX.Element {
  return (
    <main className="mx-auto max-w-[1360px] space-y-4 px-4 py-8 sm:px-8">
      <h1 className="font-serif text-4xl font-medium">One setting is missing</h1>
      <p className="text-muted">
        The SEC gives its data only to programs that say who is asking. Add this line, with your own name and
        email address, to the file .env.local in the project folder, then stop the dashboard and start it again.
      </p>
      <pre className="overflow-x-auto rounded-sm border border-panel-border bg-panel p-4 text-sm">SEC_CONTACT=Your Name you@example.com</pre>
    </main>
  );
}
