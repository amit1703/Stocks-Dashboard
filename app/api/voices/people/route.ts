import { withPatience } from '@/src/server/cached';
import { readVoices, startVoices } from '@/src/server/voices';
import { addPerson, setFollowing, setRemoved } from '@/src/server/voicesList';

export const dynamic = 'force-dynamic';

/** Follows a channel: { "link": "https://www.youtube.com/@…" }. A problem with the link is an answer with "error" and status 422. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const answer = await addPerson(String(body?.link ?? ''), { sure: body?.sure === true });
  return Response.json(answer, { status: 'error' in answer ? 422 : 200 });
}

/** The switch: { "id": "neil", "following": false }. {"removed": false} puts back someone who was taken off the list. */
export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== 'string') return Response.json({ error: 'missing_id' }, { status: 400 });
  if (body.removed === false) {
    setRemoved(body.id, false);
    return Response.json(readVoices());
  }
  const answer = await setFollowing(body.id, body.following === true, { sure: body.sure === true });
  return Response.json(answer, { status: 'error' in answer ? 422 : 200 });
}

/** Takes someone off the list. */
export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'missing_id' }, { status: 400 });
  setRemoved(id, true);
  await withPatience(startVoices().done, 500);
  return Response.json(readVoices());
}
