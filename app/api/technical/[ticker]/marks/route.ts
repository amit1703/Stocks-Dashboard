import { addMark, listMarks, removeMark } from '@/src/server/technical';
import { markSchema } from '@/src/technical/schema';

type Context = { params: Promise<{ ticker: string }> };

const newMark = markSchema.pick({ kind: true, value: true });

export async function GET(_request: Request, { params }: Context) {
  return Response.json(await listMarks((await params).ticker));
}

export async function POST(request: Request, { params }: Context) {
  const { data } = newMark.safeParse(await request.json().catch(() => null));
  if (!data) return Response.json({ error: 'invalid_mark' }, { status: 400 });
  return Response.json(await addMark((await params).ticker, data.kind, data.value));
}

export async function DELETE(request: Request, { params }: Context) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id || !/^\d+$/.test(id)) return Response.json({ error: 'missing_id' }, { status: 400 });
  await removeMark((await params).ticker, Number(id));
  return new Response(null, { status: 204 });
}
