'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type JSX, type KeyboardEvent } from 'react';
import type { SearchResult } from '@/src/contract/types';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Icon } from './icons';
import { stockPath, technicalPath } from './paths';
import { useWatchlist } from './useWatchlist';
import { WatchlistToggle } from './WatchlistToggle';

const MIN_LENGTH = 2;
const DEBOUNCE_MS = 200;
const MAX_RESULTS = 8;

/** The answer to one query. `results` is null when the search failed. */
interface Answer { query: string; results: SearchResult[] | null; isSetupMissing?: boolean; }

export function SearchBox(): JSX.Element {
  const t = useMessages();
  const { nav } = t.technical.shell;
  const router = useRouter();
  const pathname = usePathname();
  const listId = useId();
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [selected, setSelected] = useState(0);
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Enter pressed before the results arrived: open the first one when they do.
  const openFirst = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const [keys, setKeys] = useState('');   // the shortcut as this keyboard names it; the server does not know which it is

  // ⌘K, or Ctrl+K, leads to the box from anywhere on the page.
  useEffect(() => {
    setKeys(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K');
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const query = text.trim();
  const current = answer?.query === query ? answer : null;
  const results = current?.results ?? [];
  const showList = open && query.length >= MIN_LENGTH;
  const watchlist = useWatchlist(showList && results.length > 0);

  // A search made on the Technical screen stays on it.
  const mainPath = pathname.startsWith('/technical') ? technicalPath : stockPath;

  function finish() {
    openFirst.current = false;
    setText('');
    setAnswer(null);
    setOpen(false);
  }
  function go(ticker: string) {
    finish();
    router.push(mainPath(ticker));
  }
  function close() {
    openFirst.current = false;
    setOpen(false);
  }
  const goRef = useRef(go);
  useEffect(() => { goRef.current = go; });

  useEffect(() => {
    if (query.length < MIN_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let found: SearchResult[] | null = null;
      let isSetupMissing = false;
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (response.ok) found = ((await response.json()) as SearchResult[]).slice(0, MAX_RESULTS);
        else isSetupMissing = (await response.json()).error === 'sec_contact_missing';
      } catch {
        // Reported below as a failed search, unless a newer query replaced this one.
      }
      if (controller.signal.aborted) return;
      if (openFirst.current && found?.length) return goRef.current(found[0].ticker);
      openFirst.current = false;
      setAnswer({ query, results: found, isSetupMissing });
      setSelected(0);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, attempt]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!query) return;
      if (query.length < MIN_LENGTH) return go(query);
      if (!open) return setOpen(true);
      if (results.length > 0) return go(results[selected].ticker);
      if (current?.results) return;
      openFirst.current = true;
      if (current) {
        // The last search failed: try it again.
        setAnswer(null);
        setAttempt(attempt + 1);
      }
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.length > 0) {
      event.preventDefault();
      if (!open) return setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setSelected((selected + step + results.length) % results.length);
    }
  }

  return (
    <div
      className="relative w-full"
      // Also from the buttons beside the results.
      onKeyDown={(event) => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) close(); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}
    >
      <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label={t.search}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results.length > 0 ? `${listId}-${selected}` : undefined}
        placeholder={t.search}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={text}
        onChange={(event) => {
          openFirst.current = false;
          setText(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        // Not under 16 pixels on a phone, or the browser zooms into the page when the box is pressed.
        className="w-full rounded-[10px] border border-line bg-transparent py-2 ps-9 pe-3 text-base placeholder:text-muted hover:border-faint focus:border-faint focus:outline-none md:pe-14 md:text-sm"
      />
      {keys && !text && (
        // The direction is set inside, because on the element itself it would also decide which side is its end.
        <span aria-hidden="true" className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 max-md:hidden">
          <kbd dir="ltr" className="block rounded-md border border-line px-1.5 font-sans text-xs leading-normal text-muted">{keys}</kbd>
        </span>
      )}
      {showList && (
        // Wider than the box on a wide screen, where the box is small and stands at the end of the bar.
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-panel shadow-lg shadow-black/40 lg:start-auto lg:w-[28rem]">
          {results.length > 0 ? (
            <div className="flex">
              <ul id={listId} role="listbox" aria-label={t.companies} className="min-w-0 flex-1">
                {results.map((result, index) => (
                  <li
                    key={result.ticker}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === selected}
                    // Keeps the focus in the input, whose blur would close the list before the click lands.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setSelected(index)}
                    onClick={() => go(result.ticker)}
                    // Names are cut at their end, which is on the right in both directions.
                    dir="ltr"
                    className="h-11 cursor-pointer truncate px-5 leading-11 aria-selected:bg-white/6 rtl:text-right"
                  >
                    <span className="font-semibold">{result.ticker}</span>
                    <span className="text-muted"> — {result.name}</span>
                  </li>
                ))}
              </ul>
              {/* Beside the options and as high as they are, because an option cannot hold a link or a button. */}
              <div>
                {results.map(({ ticker }) => (
                  <div key={ticker} className="flex h-11 items-center">
                    {[{ name: nav.fundamentals, href: stockPath(ticker) }, { name: nav.technical, href: technicalPath(ticker) }].map(({ name, href }) => (
                      <Link
                        key={href} href={href} aria-label={`${name} ${ticker}`} onClick={finish} onMouseDown={(event) => event.preventDefault()}
                        // On a phone the names need the room, and the result itself already leads to this screen.
                        className={`flex h-11 items-center px-2 text-sm text-muted hover:text-text hover:underline ${href === mainPath(ticker) ? 'max-sm:hidden' : ''}`}
                      >
                        {name}
                      </Link>
                    ))}
                    <WatchlistToggle ticker={ticker} watchlist={watchlist} onMouseDown={(event) => event.preventDefault()} />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p role="status" className="px-5 py-2.5 whitespace-pre-line text-muted">
              {!current ? t.searching : current.results ? t.noCompanyFound
                : current.isSetupMissing ? t.searchNeedsSetup
                  : t.searchFailed}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
