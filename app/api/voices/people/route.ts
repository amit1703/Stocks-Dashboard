import { withPatience } from '@/src/server/cached';
import { readVoices, startVoices } from '@/src/server/voices';
import { addPerson, removePerson } from '@/src/server/voicesList';

export const dynamic = 'force-dynamic';

/** Follows a channel: { "link": "https://www.youtube.com/@…" }. A problem with the link is an answer with "error" and status 422. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const answer = await addPerson(String(body?.link ?? ''), { sure: body?.sure === true });
  return Response.json(answer, { status: 'error' in answer ? 422 : 200 });
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'missing_id' }, { status: 400 });
  removePerson(id);
  await withPatience(startVoices().done, 500);
  return Response.json(readVoices());
}
