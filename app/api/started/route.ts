import { startedAt } from '@/src/server/startedAt';

export const dynamic = 'force-dynamic';

/** When this run of the site started, for a tab that was left open. See FreshTab. */
export async function GET() {
  return Response.json(startedAt());
}
