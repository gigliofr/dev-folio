import 'server-only';

// Inoltra una richiesta del browser all'API Go. Browser e API restano così
// sulla stessa origine: niente CORS e il cookie di refresh (SameSite=Strict) funziona.
const apiBase = (process.env.DEVFOLIO_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

const forwardRequestHeaders = [
  'accept',
  'accept-language',
  'authorization',
  'content-type',
  'cookie',
  'user-agent',
  'x-forwarded-for',
  'cf-connecting-ip',
  'x-request-id'
];

const dropResponseHeaders = ['content-encoding', 'content-length', 'transfer-encoding', 'connection'];

export async function proxy(request: Request, path: string): Promise<Response> {
  const incoming = new URL(request.url);
  const target = `${apiBase}${path}${incoming.search}`;

  const headers = new Headers();
  for (const name of forwardRequestHeaders) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('x-forwarded-proto', incoming.protocol.replace(':', ''));
  headers.set('x-forwarded-host', request.headers.get('host') ?? incoming.host);

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
      cache: 'no-store',
      // Necessario per inoltrare un body in streaming con fetch di Node.
      ...(hasBody ? { duplex: 'half' } : {})
    } as RequestInit);
  } catch {
    return Response.json({ error: 'servizio non raggiungibile' }, { status: 502 });
  }

  const out = new Headers(upstream.headers);
  for (const name of dropResponseHeaders) out.delete(name);
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}
