import { NewsBrief } from '@/src/ui/news/NewsBrief';
import { MarketLine } from '@/src/ui/shell/MarketLine';
import { WatchlistPanel } from '@/src/ui/shell/WatchlistPanel';

export default function Home() {
  return (
    <main className="mx-auto max-w-[1760px] space-y-8 px-5 py-8 sm:px-8 sm:py-10 xl:px-12">
      <MarketLine />
      <div className="grid gap-x-20 gap-y-16 xl:grid-cols-2">
        <WatchlistPanel />
        <NewsBrief />
      </div>
    </main>
  );
}
