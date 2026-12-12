import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundTo, setVolume, sessionVolume, muscleVolume, e1rm, countsBothSides } from '../src/core/calc.js';
import { uid } from '../src/core/ids.js';

const bench = { id: 'bench-press', primaryMuscle: 'Chest', secondaryMuscles: ['Triceps', 'Front Delts'], isBodyweight: false };
const pullup = { id: 'pull-up', primaryMuscle: 'Lats/Upper Back', secondaryMuscles: ['Biceps'], isBodyweight: true };
const working = (reps, weight, extra = {}) => ({ reps, weight, done: true, isWarmup: false, ...extra });

test('set volume is reps times weight for a done working set', () => {
  assert.equal(setVolume(working(8, 185), bench), 1480);
});

test('warm-up sets have zero volume', () => {
  assert.equal(setVolume(working(8, 185, { isWarmup: true }), bench), 0);
});

test('sets not yet ticked have zero volume', () => {
  assert.equal(setVolume(working(8, 185, { done: false }), bench), 0);
});

test('bodyweight exercise volume uses bodyweight at time plus added weight', () => {
  assert.equal(setVolume(working(10, 25, { bodyweightAtTime: 180 }), pullup), 2050);
});

test('bodyweight exercise with no bodyweight recorded stays finite', () => {
  const v = setVolume(working(10, 0), pullup);
  assert.equal(v, 0);
  assert.ok(Number.isFinite(v));
});

test('muscle volume credits primary fully and secondaries at half', () => {
  const sessions = [{ entries: [{ exerciseId: 'bench-press', sets: [working(8, 185)] }] }];
  assert.deepEqual(muscleVolume(sessions, { 'bench-press': bench }), { Chest: 1480, Triceps: 740, 'Front Delts': 740 });
});

test('e1rm uses Epley for 2-12 reps', () => {
  assert.ok(Math.abs(e1rm({ reps: 5, weight: 200 }, bench) - 233.333) < 0.01);
});

test('e1rm of a single is the weight', () => {
  assert.equal(e1rm({ reps: 1, weight: 200 }, bench), 200);
});

test('e1rm is null outside 1-12 reps', () => {
  assert.equal(e1rm({ reps: 13, weight: 200 }, bench), null);
  assert.equal(e1rm({ reps: 0, weight: 200 }, bench), null);
});

test('roundTo rounds to nearest 5 by default', () => {
  assert.equal(roundTo(148), 150);
  assert.equal(roundTo(147.4), 145);
  assert.equal(roundTo(129.5), 130);
});

test('uid returns distinct strings', () => {
  assert.notEqual(uid(), uid());
});

test('dumbbell volume counts the weight on both sides, unless turned off', () => {
  const db = { id: 'db', equipment: 'Dumbbell', primaryMuscle: 'Chest', secondaryMuscles: [] };
  assert.equal(setVolume(working(10, 80), db), 1600);
  assert.equal(setVolume(working(10, 80), { ...db, bothSides: false }), 800);
  assert.equal(setVolume(working(10, 80), { ...db, equipment: 'Barbell' }), 800);
  assert.equal(countsBothSides(undefined), false);
  const s = { entries: [{ exerciseId: 'db', sets: [working(10, 80)] }] };
  assert.equal(sessionVolume(s, { db }), 1600);
  assert.equal(muscleVolume([s], { db }).Chest, 1600);
});
