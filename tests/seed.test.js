import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUSCLES, STARTER_EXERCISES, DEFAULT_SETTINGS } from '../src/core/seed.js';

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
  assert.deepEqual(DEFAULT_SETTINGS, { bodyweight: null, deloadWeightPct: 80, deloadSetFraction: 2 / 3, rpeEnabled: false, lastBackupAt: null });
});
