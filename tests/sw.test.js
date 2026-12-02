import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const listed = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('service worker precaches every app file, so offline never hits a missing module', () => {
  const tracked = execSync('git ls-files src vendor icons index.html styles.css manifest.webmanifest', { encoding: 'utf8' })
    .trim().split('\n').filter(Boolean);
  const missing = tracked.filter(f => !listed.includes(f));
  assert.deepEqual(missing, [], `add these to FILES in sw.js: ${missing.join(', ')}`);
});

test('service worker install bypasses the HTTP cache', () => {
  assert.match(sw, /cache:\s*'reload'/);
});

test("activate only deletes Workout's own old caches, never other apps' on the same origin", () => {
  assert.match(sw, /k\.startsWith\('st-'\)\s*&&\s*k !== CACHE/);
});
