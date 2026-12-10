// API client shared by the web portal and the iOS / Android apps.
// In the browser, /api is proxied by Next.js to the NestJS server (same origin, no CORS).
const TOKEN_KEY = 't360.token';
const SERVER_KEY = 't360.server';

const inBrowser = () => typeof window !== 'undefined';
const storage = () => (inBrowser() ? window.localStorage : null);

export const isNative = () => inBrowser() && !!window.Capacitor?.isNativePlatform?.();
export const platform = () => (inBrowser() && window.Capacitor?.getPlatform?.()) || 'web';

/** In the browser the API is same-origin; inside the native apps it is a configurable server URL. */
export function serverUrl() {
  const saved = storage()?.getItem(SERVER_KEY);
  if (saved) return saved.replace(/\/+$/, '');
  if (isNative()) return platform() === 'android' ? 'http://10.0.2.2:5050' : 'http://localhost:5050';
  return '';
}
export function setServerUrl(url) {
  if (url) storage()?.setItem(SERVER_KEY, url.trim().replace(/\/+$/, ''));
  else storage()?.removeItem(SERVER_KEY);
}

export const getToken = () => storage()?.getItem(TOKEN_KEY) ?? null;
export const setToken = (t) => (t ? storage()?.setItem(TOKEN_KEY, t) : storage()?.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || {};
  }
}

function qs(query) {
  if (!query) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export async function api(path, { method = 'GET', body, query, signal, headers: extra } = {}) {
  const headers = { Accept: 'application/json', ...(extra || {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${serverUrl()}/api${path}${qs(query)}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(isNative() ? `Cannot reach the server at ${serverUrl()}. Check the server address in Settings and that you are on the same Wi-Fi.` : 'Cannot reach the server. Is it running?', 0);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401 && token) {
    setToken(null);
    window.dispatchEvent(new CustomEvent('auth:expired'));
  }
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.details);
  return data;
}

export const get = (path, query, opts) => api(path, { query, ...opts });
export const post = (path, body, opts) => api(path, { method: 'POST', body: body ?? {}, ...opts });

/** A fresh key for one money-moving action (one per payment dialog): retries with it are recorded once. */
export const newIdempotencyKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
export const put = (path, body) => api(path, { method: 'PUT', body: body ?? {} });
export const del = (path) => api(path, { method: 'DELETE' });

/** Download a file from an authenticated endpoint (e.g. the database backup). */
export async function download(path, filename) {
  const res = await fetch(`${serverUrl()}/api${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new ApiError('Download failed.', res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
