import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExport, parseImport } from '../src/core/backup.js';

const data = {
  exercises: [{ id: 'bench', name: 'Bench Press' }],
  templates: [{ id: 't1', name: 'UL', cycleCount: 6, days: [] }],
  programs: [],
  sessions: [{ id: 's1', entries: [] }],
  days: [{ id: 'sd1', name: 'Push A', exercises: [{ exerciseId: 'bench', defaultSets: 3 }] }],
  settings: { bodyweight: 180, deloadWeightPct: 80, deloadSetFraction: 2 / 3, rpeEnabled: false, lastBackupAt: null, theme: 'cobalt' },
};

test('export then import round-trips the data', () => {
  const file = buildExport(data, '2026-11-29T00:00:00.000Z');
  assert.equal(file.app, 'strength-tracker');
  assert.equal(file.version, 1);
  assert.deepEqual(parseImport(JSON.stringify(file)), data);
});

test('invalid JSON is rejected with a readable message', () => {
  assert.throws(() => parseImport('nope'), { message: "This file isn't valid JSON" });
});

test('a JSON file from something else is rejected', () => {
  assert.throws(() => parseImport('{}'), { message: "This isn't a Strength Tracker backup" });
});

test('an incomplete backup is rejected', () => {
  assert.throws(() => parseImport('{"app":"strength-tracker","version":1}'), { message: 'This backup is incomplete' });
});

test('an unknown backup version is rejected', () => {
  const file = { ...buildExport(data, 'x'), version: 2 };
  assert.throws(() => parseImport(JSON.stringify(file)), /version/);
});

const wrap = (over) => JSON.stringify({ ...buildExport(data, 'x'), ...over });

test('a backup with non-object records is rejected', () => {
  assert.throws(() => parseImport(wrap({ sessions: [1, null] })), { message: 'This backup is damaged' });
});

test('a backup with records missing an id is rejected', () => {
  assert.throws(() => parseImport(wrap({ exercises: [{ name: 'x' }] })), { message: 'This backup is damaged' });
});

test('a backup with sessions missing entries or sets is rejected', () => {
  assert.throws(() => parseImport(wrap({ sessions: [{ id: 's1' }] })), { message: 'This backup is damaged' });
  assert.throws(() => parseImport(wrap({ sessions: [{ id: 's1', entries: [{ exerciseId: 'b' }] }] })), { message: 'This backup is damaged' });
});

test('imported settings are filled in from defaults', () => {
  const out = parseImport(wrap({ settings: { bodyweight: 200 } }));
  assert.equal(out.settings.bodyweight, 200);
  assert.equal(out.settings.deloadWeightPct, 80);
  assert.equal(out.settings.deloadSetFraction, 2 / 3);
});

test('saved days: an older backup without them imports with an empty library', () => {
  const file = buildExport(data, '2026-11-29T00:00:00.000Z');
  delete file.days;
  assert.deepEqual(parseImport(JSON.stringify(file)).days, []);
});

test('saved days: a damaged saved day is rejected', () => {
  const file = buildExport(data, '2026-11-29T00:00:00.000Z');
  file.days = [{ name: 'no id' }];
  assert.throws(() => parseImport(JSON.stringify(file)), { message: 'This backup is damaged' });
});

test('import rejects a saved day without a name or exercises list', () => {
  const file = JSON.parse(JSON.stringify(buildExport({ exercises: [], templates: [], programs: [], sessions: [], days: [{ id: 'x' }], settings: {} }, 't')));
  assert.throws(() => parseImport(JSON.stringify(file)), /damaged/);
});
