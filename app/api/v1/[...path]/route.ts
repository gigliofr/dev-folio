import { proxy } from '@/lib/proxy';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

async function handler(request: Request, { params }: Context) {
  const path = (await params).path.map(encodeURIComponent).join('/');
  return proxy(request, `/api/v1/${path}`);
}

export { handler as GET, handler as POST, handler as PUT, handler as DELETE, handler as PATCH };
