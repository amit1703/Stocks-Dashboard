import { withPatience } from '@/src/server/cached';
import { readVoices, startVoices } from '@/src/server/voices';
import { addVideo, setVideoRemoved, setVideoSeen } from '@/src/server/voicesList';

export const dynamic = 'force-dynamic';

/** Adds one video of any age: { "link": "https://www.youtube.com/watch?v=…" }. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const answer = await addVideo(String(body?.link ?? ''));
  return Response.json(answer, { status: 'error' in answer ? 422 : 200 });
}

/** { "id": "0fmjqAjptKk", "removed": false } puts back a video that was removed, with its summary. { "id": …, "seen": true } marks one that the reader saw. */
export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.id === 'string' && typeof body.seen === 'boolean') {
    setVideoSeen(body.id, body.seen);
    return Response.json(readVoices());
  }
  if (typeof body?.id !== 'string' || body.removed !== false) return Response.json({ error: 'missing_id' }, { status: 400 });
  setVideoRemoved(body.id, false);
  return Response.json(readVoices());
}

/** Takes one video off the screen, however it came there. */
export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'missing_id' }, { status: 400 });
  setVideoRemoved(id, true);
  await withPatience(startVoices().done, 500);
  return Response.json(readVoices());
}
