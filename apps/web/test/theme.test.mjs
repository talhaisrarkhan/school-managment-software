import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { ACCENTS, DEFAULT_THEME, MODES, THEME_BOOT_SCRIPT, THEME_KEY, normalizeTheme, resolveMode } from '../src/lib/theme-boot.js';

test('normalizeTheme keeps valid choices', () => {
  for (const mode of MODES) for (const { id } of ACCENTS) assert.deepEqual(normalizeTheme({ mode, accent: id }), { mode, accent: id });
});

test('normalizeTheme falls back to defaults for unknown or hostile input', () => {
  assert.deepEqual(normalizeTheme(null), DEFAULT_THEME);
  assert.deepEqual(normalizeTheme('dark'), DEFAULT_THEME);
  assert.deepEqual(normalizeTheme({ mode: 'neon', accent: '"><script>' }), DEFAULT_THEME);
  assert.deepEqual(normalizeTheme({ mode: 'light', accent: 'pink' }), { mode: 'light', accent: DEFAULT_THEME.accent });
});

test('resolveMode follows the OS only for system', () => {
  assert.equal(resolveMode('system', true), 'dark');
  assert.equal(resolveMode('system', false), 'light');
  assert.equal(resolveMode('light', true), 'light');
  assert.equal(resolveMode('dark', false), 'dark');
  assert.equal(resolveMode('bogus', false), 'dark');
});

/** Runs the inline boot script against a fake document/localStorage and returns what it wrote onto <html>. */
function boot(stored, prefersDark = false) {
  const attrs = {}; const style = {};
  const ctx = {
    localStorage: { getItem: (k) => (k === THEME_KEY ? stored : null) },
    matchMedia: () => ({ matches: prefersDark }),
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, style } },
  };
  vm.runInNewContext(THEME_BOOT_SCRIPT, ctx);
  return { ...attrs, colorScheme: style.colorScheme };
}

test('boot script applies a saved theme before paint', () => {
  assert.deepEqual(boot(JSON.stringify({ mode: 'light', accent: 'violet' })), { 'data-theme': 'light', 'data-accent': 'violet', colorScheme: 'light' });
  assert.equal(boot(JSON.stringify({ mode: 'system', accent: 'blue' }), true)['data-theme'], 'dark');
});

test('boot script only writes whitelisted values', () => {
  for (const stored of [null, 'not json', '{"mode":"x","accent":"<img onerror=alert(1)>"}', '[]']) {
    const out = boot(stored);
    assert.equal(out['data-theme'], DEFAULT_THEME.mode);
    assert.equal(out['data-accent'], DEFAULT_THEME.accent);
  }
});
