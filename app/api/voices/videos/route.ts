import { withPatience } from '@/src/server/cached';
import { readVoices, startVoices } from '@/src/server/voices';
import { addVideo, removeVideo } from '@/src/server/voicesList';

export const dynamic = 'force-dynamic';

/** Adds one video of any age: { "link": "https://www.youtube.com/watch?v=…" }. {"follow": true} also follows its channel. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const answer = await addVideo(String(body?.link ?? ''), { follow: body?.follow === true });
  return Response.json(answer, { status: 'error' in answer ? 422 : 200 });
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'missing_id' }, { status: 400 });
  removeVideo(id);
  await withPatience(startVoices().done, 500);
  return Response.json(readVoices());
}
