import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_FILES, BUILDS, guessOs, missingMessage, releaseBase, DEFAULT_REPO } from '../src/lib/app-files.js';

test('every build and alternative is a known Taleem360 file', () => {
  assert.equal(APP_FILES.length, 6);
  for (const f of APP_FILES) assert.match(f.file, /^Taleem360-[a-z0-9-]+\.(exe|zip|dmg|deb|tar\.gz|apk)$/);
  assert.deepEqual(BUILDS.map((b) => b.os), ['Windows', 'macOS', 'Linux', 'Android']);
});

test('releaseBase defaults to the public GitHub release and rejects bad overrides', () => {
  assert.equal(releaseBase({}), `https://github.com/${DEFAULT_REPO}/releases/latest/download`);
  assert.equal(releaseBase({ DOWNLOAD_REPO: 'acme/apps' }), 'https://github.com/acme/apps/releases/latest/download');
  assert.equal(releaseBase({ DOWNLOAD_REPO: '../../evil' }), `https://github.com/${DEFAULT_REPO}/releases/latest/download`);
  assert.equal(releaseBase({ DOWNLOAD_BASE: 'https://cdn.example.com/apps/' }), 'https://cdn.example.com/apps');
  assert.equal(releaseBase({ DOWNLOAD_BASE: 'http://insecure.example.com' }), `https://github.com/${DEFAULT_REPO}/releases/latest/download`);
});

test('missingMessage only echoes known systems', () => {
  assert.match(missingMessage('Android', 'not-built'), /^The Android app has not been published yet/);
  assert.equal(missingMessage('<script>', 'whatever'), missingMessage('', 'not-built'));
});

test('guessOs recognises the common systems', () => {
  assert.equal(guessOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'Windows');
  assert.equal(guessOs('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), 'Android');
  assert.equal(guessOs('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), 'iPhone');
  assert.equal(guessOs('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', 5), 'iPhone');
  assert.equal(guessOs('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)'), 'macOS');
  assert.equal(guessOs('Mozilla/5.0 (X11; Linux x86_64)'), 'Linux');
  assert.equal(guessOs(''), null);
});
