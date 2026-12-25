import { withPatience } from '@/src/server/cached';
import { readVoices, startVoices } from '@/src/server/voices';

export const dynamic = 'force-dynamic';

/** What is stored, at once. */
export async function GET() {
  return Response.json(readVoices());
}

/** Starts to look for new videos. Waits a moment, in which a check that finds nothing ends, but not for the summaries. {"force": true} does not wait for the next check. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  await withPatience(startVoices({ force: body?.force === true }).done, 1500);
  return Response.json(readVoices());
}
