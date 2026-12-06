// Theme preferences shared by the pre-paint boot script (app/layout.jsx) and the client hook (lib/theme.js).
// A preference is { mode: 'dark' | 'light' | 'system', accent: one of ACCENTS[].id }, kept per device in localStorage.

export const THEME_KEY = 'taleem360.theme';
export const MODES = ['dark', 'light', 'system'];
export const ACCENTS = [
  { id: 'green', label: 'Grass', swatch: '#4fc34a' },
  { id: 'crimson', label: 'Crimson', swatch: '#ea2845' },
  { id: 'blue', label: 'Ocean', swatch: '#3b82f6' },
  { id: 'violet', label: 'Violet', swatch: '#8b5cf6' },
  { id: 'amber', label: 'Amber', swatch: '#f59e0b' },
];
export const DEFAULT_THEME = { mode: 'dark', accent: 'green' };
/** Browser chrome colour (meta theme-color) for each resolved mode. */
export const THEME_COLOR = { dark: '#050303', light: '#f7f7f5' };

/** Accepts anything (parsed storage, user input) and returns a valid preference; unknown values fall back to the defaults. */
export function normalizeTheme(value) {
  const v = value && typeof value === 'object' ? value : {};
  return {
    mode: MODES.includes(v.mode) ? v.mode : DEFAULT_THEME.mode,
    accent: ACCENTS.some((a) => a.id === v.accent) ? v.accent : DEFAULT_THEME.accent,
  };
}

/** 'system' follows the OS setting; the other modes are taken as they are. */
export function resolveMode(mode, prefersDark) {
  if (mode === 'system') return prefersDark ? 'dark' : 'light';
  return mode === 'light' ? 'light' : 'dark';
}

/**
 * Inline script for <head>: applies the saved theme to <html> before first paint so pages never flash the wrong theme.
 * It only ever writes whitelisted values, whatever localStorage holds.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var M=${JSON.stringify(MODES)},A=${JSON.stringify(ACCENTS.map((a) => a.id))},t={};try{t=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_KEY)})||'{}')||{}}catch(e){}var m=M.indexOf(t.mode)>-1?t.mode:${JSON.stringify(DEFAULT_THEME.mode)},a=A.indexOf(t.accent)>-1?t.accent:${JSON.stringify(DEFAULT_THEME.accent)};if(m==='system')m=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var r=document.documentElement;r.setAttribute('data-theme',m);r.setAttribute('data-accent',a);r.style.colorScheme=m}catch(e){}})();`;
