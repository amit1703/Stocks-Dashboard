import { listMarket } from '@/src/server/market';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(await listMarket());
}
