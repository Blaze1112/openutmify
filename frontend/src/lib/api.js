import { goto } from '$app/navigation';
import { browser } from '$app/environment';

const TOKEN = 'openutm_token';
const USER = 'openutm_user';

export const getToken = () => (browser ? localStorage.getItem(TOKEN) : null);
export const getStoredUser = () => {
  try { return JSON.parse(localStorage.getItem(USER) || 'null'); } catch { return null; }
};
export const saveSession = (token, user) => {
  localStorage.setItem(TOKEN, token);
  localStorage.setItem(USER, JSON.stringify(user));
};
export const logout = () => {
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(USER);
  goto('/');
};

/** fetch para a API com token JWT; 401 termina a sessão. */
export async function api(path, { method = 'GET', body, query } = {}) {
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v != null)).toString() : '';
  const headers = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`/api${path}${qs}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Sem ligação ao servidor');
  }
  if (res.status === 401 && token && !path.startsWith('/auth/login')) {
    logout();
    throw new Error('Sessão expirada');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data;
}

export const money = (v, currency = 'R$') =>
  `${currency} ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const int = (v) => Number(v || 0).toLocaleString('pt-BR');
export const pct = (v) => `${Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
export const dt = (v) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
