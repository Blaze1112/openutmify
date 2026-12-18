import crypto from 'crypto';
import { HttpError } from './http';

/**
 * Cliente mínimo da Graph API / Marketing API da Meta.
 * META_GRAPH_URL permite apontar para um servidor simulado nos testes.
 */
export const META_VERSION = () => process.env.META_API_VERSION || 'v26.0';
const BASE = () => (process.env.META_GRAPH_URL || 'https://graph.facebook.com').replace(/\/$/, '');

export const metaConfigured = () => Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);

export class MetaError extends HttpError {
  constructor(status: number, message: string, public code?: number, public subcode?: number) {
    super(status, message);
  }
  /** Token expirado, revogado ou sem permissão. */
  get isAuth() {
    const c = this.code ?? 0;
    return c === 190 || c === 102 || c === 10 || (c >= 200 && c < 300);
  }
}

const proof = (token: string) =>
  process.env.META_APP_SECRET
    ? crypto.createHmac('sha256', process.env.META_APP_SECRET).update(token).digest('hex')
    : undefined;

const toParams = (params: Record<string, unknown>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    p.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  }
  return p;
};

async function request(method: 'GET' | 'POST', urlOrPath: string, token: string | null, params: Record<string, unknown> = {}) {
  const url = urlOrPath.startsWith('http') ? new URL(urlOrPath) : new URL(`${BASE()}/${META_VERSION()}/${urlOrPath.replace(/^\//, '')}`);
  const all = { ...params };
  if (token && !url.searchParams.has('access_token')) {
    all.access_token = token;
    const p = proof(token);
    if (p) all.appsecret_proof = p;
  }
  let res: Response;
  try {
    if (method === 'GET') {
      toParams(all).forEach((v, k) => url.searchParams.set(k, v));
      res = await fetch(url, { signal: AbortSignal.timeout(25000) });
    } else {
      res = await fetch(url, { method, body: toParams(all), signal: AbortSignal.timeout(25000) });
    }
  } catch {
    throw new MetaError(502, 'Não foi possível contactar a Meta');
  }
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = body.error ?? {};
    const msg = e.error_user_msg || e.message || `Erro da Meta (${res.status})`;
    throw new MetaError(e.code === 190 ? 401 : 502, `Meta: ${msg}`, e.code, e.error_subcode);
  }
  return body;
}

export const graphGet = (path: string, token: string | null, params?: Record<string, unknown>) => request('GET', path, token, params);
export const graphPost = (path: string, token: string | null, params?: Record<string, unknown>) => request('POST', path, token, params);

/** Percorre todas as páginas (`paging.next`) até um limite de segurança. */
export async function graphAll<T = any>(path: string, token: string, params: Record<string, unknown> = {}, maxPages = 50): Promise<T[]> {
  const out: T[] = [];
  let page = await graphGet(path, token, { limit: 200, ...params });
  for (let i = 0; i < maxPages; i++) {
    out.push(...(page.data ?? []));
    const next = page.paging?.next;
    if (!next) break;
    page = await request('GET', next, null);
  }
  return out;
}

/** Moedas sem casas decimais na Meta (orçamentos enviados em unidades inteiras). */
const NO_DECIMALS = new Set(['CLP', 'COP', 'CRC', 'HUF', 'ISK', 'IDR', 'JPY', 'KRW', 'PYG', 'TWD', 'VND']);
export const minorFactor = (currency?: string | null) => (currency && NO_DECIMALS.has(currency.toUpperCase()) ? 1 : 100);
export const fromMinor = (v: unknown, currency?: string | null) =>
  v === undefined || v === null || v === '' || Number(v) === 0 ? null : Number(v) / minorFactor(currency);
export const toMinor = (v: number, currency?: string | null) => String(Math.round(v * minorFactor(currency)));

/** Lê o par "Nome|ID" usado nas UTMs; devolve o ID (último segmento numérico) se existir. */
export const idFromUtm = (v?: string | null) => {
  if (!v) return undefined;
  const parts = v.split('|').map((s) => s.trim());
  const last = parts[parts.length - 1];
  return /^\d{5,}$/.test(last) ? last : undefined;
};
