import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUSCLES, STARTER_EXERCISES, DEFAULT_SETTINGS, backfillStarters } from '../src/core/seed.js';
import { EQUIPMENT, ATTACHMENTS } from '../src/core/equipment.js';

test('there are exactly the 16 muscles from the spec', () => {
  assert.deepEqual(MUSCLES, ['Chest', 'Front Delts', 'Side Delts', 'Rear Delts', 'Lats/Upper Back', 'Traps', 'Lower Back',
    'Biceps', 'Triceps', 'Forearms', 'Abs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Adductors']);
});

test('every starter exercise uses known muscles', () => {
  for (const ex of STARTER_EXERCISES) {
    assert.ok(MUSCLES.includes(ex.primaryMuscle), `${ex.id} primary`);
    for (const m of ex.secondaryMuscles) assert.ok(MUSCLES.includes(m), `${ex.id} secondary ${m}`);
    assert.ok(!ex.secondaryMuscles.includes(ex.primaryMuscle), `${ex.id} primary repeated as secondary`);
  }
});

test('starter exercise ids are unique and there are at least 35', () => {
  const ids = STARTER_EXERCISES.map(e => e.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 35);
});

test('starter bodyweight exercises are flagged', () => {
  for (const id of ['pull-up', 'chin-up', 'dip', 'push-up', 'hanging-leg-raise']) {
    assert.equal(STARTER_EXERCISES.find(e => e.id === id)?.isBodyweight, true, id);
  }
});

test('default settings match the spec', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { bodyweight: null, deloadWeightPct: 80, deloadSetFraction: 2 / 3, rpeEnabled: false, lastBackupAt: null, theme: 'signal-red' });
});

test('every starter has consistent equipment and attachment', () => {
  for (const ex of STARTER_EXERCISES) {
    assert.ok(EQUIPMENT.includes(ex.equipment), `${ex.id} equipment`);
    if (ex.equipment === 'Cable') assert.ok(ATTACHMENTS.includes(ex.attachment), `${ex.id} attachment`);
    else assert.equal(ex.attachment, null, `${ex.id} attachment`);
    assert.equal(ex.isBodyweight, ex.equipment === 'Bodyweight', `${ex.id} bodyweight`);
  }
});

test('face pull starts as a rope cable exercise', () => {
  const fp = STARTER_EXERCISES.find(e => e.id === 'face-pull');
  assert.equal(fp.equipment, 'Cable');
  assert.equal(fp.attachment, 'Rope');
});

test('backfill fills missing equipment but keeps the owner edits', () => {
  const edited = { id: 'face-pull', name: 'Face Pull (high)', primaryMuscle: 'Rear Delts', secondaryMuscles: [], isBodyweight: false, archived: false };
  const out = backfillStarters([edited], STARTER_EXERCISES);
  assert.equal(out.length, 1);
  assert.equal(out[0].name, 'Face Pull (high)');
  assert.equal(out[0].equipment, 'Cable');
  assert.equal(out[0].attachment, 'Rope');
});

test('backfill skips exercises that already have equipment, and custom ones', () => {
  const done = { id: 'face-pull', name: 'Face Pull', equipment: 'Machine', attachment: null, isBodyweight: false };
  const custom = { id: 'my-thing', name: 'Landmine Press', isBodyweight: false };
  assert.deepEqual(backfillStarters([done, custom], STARTER_EXERCISES), []);
});

test('backfill keeps an owner bodyweight choice that differs from the starter', () => {
  const backExt = { id: 'back-extension', name: 'Back Extension', isBodyweight: true };
  const dip = { id: 'dip', name: 'Dip', isBodyweight: false };
  const [a, b] = backfillStarters([backExt, dip], STARTER_EXERCISES);
  assert.deepEqual([a.equipment, a.attachment, a.isBodyweight], ['Bodyweight', null, true]);
  assert.deepEqual([b.equipment, b.attachment, b.isBodyweight], ['Other', null, false]);
});
