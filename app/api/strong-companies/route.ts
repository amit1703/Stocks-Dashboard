import { unavailableResponse } from '@/src/server/respond';
import { listStrongCompanies } from '@/src/server/strongCompanies';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return Response.json(await listStrongCompanies());
  } catch (error) {
    return unavailableResponse(error);
  }
}
