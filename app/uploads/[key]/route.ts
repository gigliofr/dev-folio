import { proxy } from '@/lib/proxy';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return proxy(request, `/uploads/${encodeURIComponent(key)}`);
}
