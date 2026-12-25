import { useCallback, useEffect, useState } from 'react';
import type { VoicesPage } from '@/src/voices/types';

const POLL = 5000; // while videos are being summarized, which takes minutes

async function send(init?: RequestInit, path = ''): Promise<VoicesPage> {
  const response = await fetch(`/api/voices${path}`, init);
  if (!response.ok) throw new Error(`Request for the videos failed with status ${response.status}`);
  return response.json();
}

/** What is stored, at once. */
export const fetchStoredVoices = () => send();
const start = (force: boolean) => send({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ force }) });

/** Shows what is stored, asks for new videos, and follows the work until it is done. */
export function useVoices(): { page: VoicesPage | null; failed: boolean; checkNow: () => void; show: (page: VoicesPage) => void; remove: (what: 'people' | 'videos', id: string) => Promise<void>; restore: (id: string) => Promise<void> } {
  const [page, setPage] = useState<VoicesPage | null>(null);
  const [failed, setFailed] = useState(false);
  const working = page?.working ?? false;

  const show = useCallback((next: VoicesPage) => { setPage(next); setFailed(false); }, []);

  useEffect(() => {
    let current = true;
    const keep = (next: VoicesPage) => { if (current) show(next); };
    send().then(keep).then(() => (current ? start(false).then(keep) : undefined)).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [show]);

  useEffect(() => {
    if (!working) return;
    let current = true;
    const timer = setInterval(() => {
      send().then((next) => { if (current) show(next); }, () => { if (current) setFailed(true); });
    }, POLL);
    return () => { current = false; clearInterval(timer); };
  }, [working, show]);

  const remove = (what: 'people' | 'videos', id: string) => send({ method: 'DELETE' }, `/${what}?id=${encodeURIComponent(id)}`).then(show, () => setFailed(true));
  const restore = (id: string) => send({ method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, removed: false }) }, '/people').then(show, () => setFailed(true));
  return { page, failed, checkNow: () => { start(true).then(show, () => setFailed(true)); }, show, remove, restore };
}
