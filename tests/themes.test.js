import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, DEFAULT_THEME, themeById, themeVars, contrast } from '../src/core/themes.js';

test('the five palettes match the spec, in order', () => {
  assert.deepEqual(THEMES.map(t => [t.id, t.name, t.bg, t.fg, t.accent]), [
    ['signal-red', 'Signal Red', '#0a0a0a', '#ececec', '#ff3b2f'],
    ['cobalt', 'Cobalt', '#08090c', '#e8ebf2', '#3d7bff'],
    ['acid', 'Acid', '#0c0d0b', '#e9ece4', '#c6ff00'],
    ['ochre', 'Ochre on Ink', '#110f0c', '#ede3d1', '#e0a43a'],
    ['mint', 'Mint Graphite', '#0e1113', '#e3e9ec', '#3ee6a8'],
  ]);
  assert.equal(DEFAULT_THEME, 'signal-red');
});

test('missing or unknown theme falls back to Signal Red', () => {
  assert.equal(themeById(undefined).id, 'signal-red');
  assert.equal(themeById('nope').id, 'signal-red');
  assert.equal(themeById('acid').id, 'acid');
});

test('derived tones mix background toward foreground', () => {
  const v = themeVars(themeById('signal-red'));
  assert.equal(v['--bg'], '#0a0a0a');
  assert.equal(v['--accent'], '#ff3b2f');
  assert.equal(v['--muted'], '#7b7b7b');
  for (const k of ['--fg', '--on-accent', '--dim', '--rule', '--faint', '--raised']) assert.match(v[k], /^#[0-9a-f]{6}$/, k);
});

test('text stays readable on every palette', () => {
  for (const t of THEMES) {
    assert.ok(contrast(t.onAccent, t.accent) >= 4.5, `${t.id} text on accent`);
    assert.ok(contrast(t.fg, t.bg) >= 12, `${t.id} text on background`);
  }
});
