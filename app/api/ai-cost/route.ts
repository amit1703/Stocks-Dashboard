import { z } from 'zod';
import { HIGHEST_LIMIT } from '@/src/ai/spending';
import { changeLimit, readSpending } from '@/src/server/spending';
import { startVoices } from '@/src/server/voices';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ limit: z.number().min(0).max(HIGHEST_LIMIT) });

/** What the AI cost this month, as an estimate. */
export async function GET() {
  return Response.json(readSpending());
}

/** The limit of a month in shekels: { "limit": 40 }. A higher one resumes the videos that waited for it; everything else is asked for by its page. */
export async function PUT(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: 'invalid_limit' }, { status: 400 });
  const { limit } = readSpending();
  changeLimit(body.data.limit);
  if (body.data.limit > limit) startVoices({ changed: true });
  return Response.json(readSpending());
}
