import { HomeView } from '@/src/ui/home/HomeView';

/** A short picture of everything. Each part leads to its own screen. */
export default function Home() {
  return (
    <main className="mx-auto max-w-[1296px] px-5 pt-8 pb-16 sm:px-8 md:pt-16 md:pb-18 xl:px-12">
      <HomeView />
    </main>
  );
}
