import { getInsiders } from '@/src/server/buyers';
import { unavailableResponse } from '@/src/server/respond';

export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  try {
    const stock = await getInsiders((await params).ticker);
    return stock ? Response.json(stock) : Response.json({ error: 'not_found' }, { status: 404 });
  } catch (error) {
    return unavailableResponse(error);
  }
}
