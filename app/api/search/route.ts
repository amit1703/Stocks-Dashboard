import { searchCompanies } from '@/src/server/search';

export async function GET(request: Request) {
  return Response.json(await searchCompanies(new URL(request.url).searchParams.get('q') ?? ''));
}
