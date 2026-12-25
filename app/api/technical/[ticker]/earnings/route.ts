import { unavailableResponse } from '@/src/server/respond';
import { listEarnings } from '@/src/server/technical';

/** When the company reported its quarterly results, in unix seconds, newest first. */
export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  try {
    return Response.json(await listEarnings((await params).ticker));
  } catch (error) {
    return unavailableResponse(error);
  }
}
