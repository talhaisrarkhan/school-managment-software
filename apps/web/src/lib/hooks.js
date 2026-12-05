'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { get } from './api.js';

/** Fetch a GET endpoint; re-runs when `path` or `query` change. Pass path=null to skip. */
export function useApi(path, query) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const key = path ? `${path}?${JSON.stringify(query || {})}` : null;
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!key) { setState({ data: null, error: null, loading: false }); return undefined; }
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    get(path, query, { signal: ctrl.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ data: null, error, loading: false }); });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Width of an element, kept current with ResizeObserver (used by charts). */
export function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const optionCache = new Map();
/** Cached dropdown options from /options/:resource. */
export function useOptions(resource, filter) {
  const key = resource ? `${resource}?${JSON.stringify(filter || {})}` : null;
  const [rows, setRows] = useState(() => (key && optionCache.get(key)?.rows) || null);
  useEffect(() => {
    if (!key) return undefined;
    const hit = optionCache.get(key);
    if (hit && Date.now() - hit.at < 60000) { setRows(hit.rows); return undefined; }
    let alive = true;
    get(`/options/${resource}`, filter).then((d) => {
      optionCache.set(key, { rows: d.rows, at: Date.now() });
      if (alive) setRows(d.rows);
    }).catch(() => alive && setRows([]));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return rows;
}
export const clearOptionCache = () => optionCache.clear();

/** Read/write a URL search param as state (keeps filters shareable and back-button friendly). */
export function useQueryParam(name, fallback = '') {
  const read = () => (typeof window === 'undefined' ? fallback : new URLSearchParams(window.location.search).get(name) ?? fallback);
  const [v, setV] = useState(read);
  const set = useCallback((next) => {
    const p = new URLSearchParams(window.location.search);
    if (next === '' || next == null) p.delete(name); else p.set(name, next);
    const s = p.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${s ? `?${s}` : ''}`);
    setV(next ?? '');
  }, [name]);
  return [v, set];
}
