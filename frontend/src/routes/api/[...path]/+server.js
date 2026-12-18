import { env } from '$env/dynamic/private';

/**
 * Proxy de /api/* para o backend (API_URL). Mantém dashboard, pixel e webhooks no mesmo domínio.
 */
const HOP = new Set(['host', 'connection', 'content-length', 'accept-encoding', 'transfer-encoding']);

async function proxy({ request, params, url, getClientAddress }) {
  const base = (env.API_URL || 'http://localhost:3333').replace(/\/$/, '');
  const target = `${base}/api/${params.path}${url.search}`;
  const headers = new Headers();
  for (const [k, v] of request.headers) if (!HOP.has(k.toLowerCase())) headers.set(k, v);
  let ip = '';
  try { ip = getClientAddress(); } catch {}
  headers.set('x-forwarded-for', request.headers.get('x-forwarded-for') || ip);
  headers.set('x-forwarded-host', url.host);
  headers.set('x-forwarded-proto', url.protocol.replace(':', ''));

  const init = { method: request.method, headers, redirect: 'manual' };
  if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.arrayBuffer();

  try {
    const res = await fetch(target, init);
    const out = new Headers(res.headers);
    out.delete('content-encoding');
    out.delete('content-length');
    return new Response(res.body, { status: res.status, headers: out });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'API indisponível' }), { status: 502, headers: { 'content-type': 'application/json' } });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;
