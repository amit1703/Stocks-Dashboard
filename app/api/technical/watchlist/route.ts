import { listTechnicalRows } from '@/src/server/technical';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(await listTechnicalRows());
}
