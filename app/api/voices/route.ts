import { readVoices, startVoices } from '@/src/server/voices';

export const dynamic = 'force-dynamic';

/** What is stored, at once. */
export async function GET() {
  return Response.json(readVoices());
}

/** Starts to look for new videos, and answers without waiting for them. {"force": true} does not wait for the next check. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  return Response.json(startVoices({ force: body?.force === true }).page);
}
