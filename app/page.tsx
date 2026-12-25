import { HomeView } from '@/src/ui/home/HomeView';

/** A short picture of everything. Each part leads to its own screen. */
export default function Home() {
  return (
    <main className="mx-auto max-w-[1760px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12">
      <HomeView />
    </main>
  );
}
