import { CompanyNotFoundError, getCompanyPage } from '@/src/server/company';

export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  try {
    return Response.json(await getCompanyPage((await params).ticker));
  } catch (error) {
    if (error instanceof CompanyNotFoundError) return Response.json({ error: 'not_found' }, { status: 404 });
    throw error;
  }
}
