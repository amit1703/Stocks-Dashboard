import { WatchlistPanel } from '@/src/ui/shell/WatchlistPanel';

export default function Home() {
  return (
    <main className="mx-auto max-w-[1280px] space-y-6 p-4">
      <div>
        <h1 className="text-2xl font-semibold">Fundamentals</h1>
        <p className="mt-1 text-muted">
          Search for a US-listed company to see its results quarter by quarter, explained in plain English.
        </p>
      </div>
      <WatchlistPanel />
    </main>
  );
}
