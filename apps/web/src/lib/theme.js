'use client';

import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_THEME, THEME_COLOR, THEME_KEY, normalizeTheme, resolveMode } from './theme-boot.js';

const EVENT = 'taleem360:theme';
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

// Last choice made on this page, used when localStorage is unavailable (private browsing, blocked storage).
let lastChoice = null;
let switchTimer = 0;

function readTheme() {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw) return normalizeTheme(JSON.parse(raw));
  } catch { /* unreadable storage: fall through */ }
  return lastChoice || DEFAULT_THEME;
}

/** Writes the resolved mode and accent onto <html> (the CSS tokens key off these attributes) and the browser chrome colour. */
function applyTheme(theme) {
  const mode = resolveMode(theme.mode, darkQuery().matches);
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.setAttribute('data-accent', theme.accent);
  root.style.colorScheme = mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[mode]);
}

/** Current theme preference plus a setter. Every caller stays in sync (same tab via an event, other tabs via storage). */
export function useTheme() {
  const [theme, setThemeState] = useState(DEFAULT_THEME);

  useEffect(() => {
    const sync = () => { const t = readTheme(); setThemeState(t); applyTheme(t); };
    sync();
    const onStorage = (e) => { if (e.key === THEME_KEY) sync(); };
    const onSystem = () => { if (readTheme().mode === 'system') sync(); };
    const mq = darkQuery();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', onStorage);
    mq.addEventListener('change', onSystem);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', onStorage);
      mq.removeEventListener('change', onSystem);
    };
  }, []);

  const setTheme = useCallback((patch) => {
    const next = normalizeTheme({ ...readTheme(), ...patch });
    lastChoice = next;
    try { localStorage.setItem(THEME_KEY, JSON.stringify(next)); } catch { /* storage blocked: lastChoice keeps it for this page */ }
    const root = document.documentElement;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-switching');
      window.clearTimeout(switchTimer);
      switchTimer = window.setTimeout(() => root.classList.remove('theme-switching'), 400);
    }
    applyTheme(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [theme, setTheme];
}
