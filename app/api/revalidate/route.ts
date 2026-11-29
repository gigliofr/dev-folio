import { revalidateTag } from 'next/cache';

export const dynamic = 'force-dynamic';

const apiBase = (process.env.DEVFOLIO_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

// Svuota la cache dei contenuti dopo un salvataggio dall'admin. Il token viene
// verificato dall'API Go: solo un amministratore può forzare l'aggiornamento.
export async function POST(request: Request) {
  const auth = request.headers.get('authorization');
  if (!auth) return Response.json({ error: 'autenticazione richiesta' }, { status: 401 });
  const me = await fetch(`${apiBase}/api/v1/admin/me`, { headers: { authorization: auth }, cache: 'no-store' }).catch(() => null);
  if (!me?.ok) return Response.json({ error: 'autenticazione richiesta' }, { status: 401 });
  revalidateTag('content');
  return new Response(null, { status: 204 });
}
