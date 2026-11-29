import { proxy } from '@/lib/proxy';

export const dynamic = 'force-dynamic';

export function GET(request: Request, { params }: { params: { key: string } }) {
  return proxy(request, `/uploads/${encodeURIComponent(params.key)}`);
}
