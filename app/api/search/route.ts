import { unavailableResponse } from '@/src/server/respond';
import { searchCompanies } from '@/src/server/search';

export async function GET(request: Request) {
  try {
    return Response.json(await searchCompanies(new URL(request.url).searchParams.get('q') ?? ''));
  } catch (error) {
    return unavailableResponse(error);
  }
}
