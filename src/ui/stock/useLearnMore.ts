import { useEffect, useRef, useState } from 'react';
import { CARD_IDS, type CardId } from '@/src/contract/ids';

const PREFIX = '#learn-';

function cardInAddress(): CardId | null {
  const { hash } = window.location;
  return hash.startsWith(PREFIX) ? CARD_IDS.find((id) => id === hash.slice(PREFIX.length)) ?? null : null;
}

/** Which card is open in the Learn more screen. It lives in the address, so the Back button closes the screen. */
export function useLearnMore() {
  const [openId, setOpenId] = useState<CardId | null>(null);
  // True while the history entry before this one is the page without the screen.
  const pushed = useRef(false);

  useEffect(() => {
    setOpenId(cardInAddress());
    const follow = () => {
      pushed.current = false;
      setOpenId(cardInAddress());
    };
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, []);

  return {
    openId,
    open(id: CardId) {
      window.history.pushState(null, '', PREFIX + id);
      pushed.current = true;
      setOpenId(id);
    },
    /** Moves to another card without adding a step to the Back button. */
    show(id: CardId) {
      window.history.replaceState(null, '', PREFIX + id);
      setOpenId(id);
    },
    close() {
      if (pushed.current) window.history.back();
      else window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setOpenId(null);
    },
  };
}
