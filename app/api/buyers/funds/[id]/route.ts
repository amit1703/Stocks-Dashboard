import { getFund } from '@/src/server/buyers';
import { unavailableResponse } from '@/src/server/respond';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const fund = await getFund((await params).id);
    return fund ? Response.json(fund) : Response.json({ error: 'not_found' }, { status: 404 });
  } catch (error) {
    return unavailableResponse(error);
  }
}
