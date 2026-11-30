import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSession, carriedWeight } from '../src/core/session.js';

const NOW = '2026-11-29T10:00:00.000Z';
const SETTINGS = { deloadWeightPct: 80, deloadSetFraction: 2 / 3, bodyweight: null };
const day = { id: 'U', name: 'Upper', isRest: false, exercises: [{ exerciseId: 'bench', defaultSets: 3 }, { exerciseId: 'row', defaultSets: 2 }] };
const program = { id: 'p1', cycleCount: 6, days: [day], cycleOrderOverrides: {} };
const set = (reps, weight) => ({ reps, weight, done: true, isWarmup: false });
const past = (cycle, sets, extra = {}) => ({
  id: `s${cycle}`, programId: 'p1', cycle, dayId: 'U', date: `2026-11-0${cycle}`, isDeload: false, inProgress: false,
  entries: [{ exerciseId: 'bench', sets }], ...extra,
});

test('new session has one entry per day exercise with blank rows from default sets', () => {
  const s = buildSession({ program, next: { cycle: 1, day, isDeload: false }, sessions: [], settings: SETTINGS, now: NOW });
  assert.equal(s.programId, 'p1');
  assert.equal(s.cycle, 1);
  assert.equal(s.dayId, 'U');
  assert.equal(s.inProgress, true);
  assert.equal(s.isDeload, false);
  assert.deepEqual(s.entries.map(e => [e.exerciseId, e.sets.length]), [['bench', 3], ['row', 2]]);
  assert.deepEqual(s.entries[0].sets[0], { reps: null, weight: null, isWarmup: false, done: false });
});

test('row count grows to match last time when more sets were logged', () => {
  const s = buildSession({ program, next: { cycle: 2, day, isDeload: false }, sessions: [past(1, [set(8, 1), set(8, 1), set(8, 1), set(8, 1)])], settings: SETTINGS, now: NOW });
  assert.equal(s.entries[0].sets.length, 4);
});

test('deload session uses the deload target count only', () => {
  const s = buildSession({ program, next: { cycle: 6, day, isDeload: true }, sessions: [past(5, [set(8, 185), set(8, 185), set(8, 185)])], settings: SETTINGS, now: NOW });
  assert.equal(s.isDeload, true);
  assert.equal(s.entries[0].sets.length, 2);
  assert.equal(s.entries[1].sets.length, 2, 'no history → default sets');
});

// --- carriedWeight: grey weight for a working set with nothing from last time ---
const row = (weight, extra = {}) => ({ reps: null, weight, isWarmup: false, done: false, ...extra });

test('carriedWeight: a later working set shows the weight typed in an earlier one', () => {
  const sets = [row(135), row(null), row(null)];
  assert.equal(carriedWeight(sets, 1), 135);
  assert.equal(carriedWeight(sets, 2), 135);
});

test('carriedWeight: the nearest earlier typed weight wins', () => {
  const sets = [row(135), row(145), row(null)];
  assert.equal(carriedWeight(sets, 2), 145);
});

test('carriedWeight: nothing typed earlier → nothing to carry', () => {
  assert.equal(carriedWeight([row(null), row(null)], 1), null);
  assert.equal(carriedWeight([row(135)], 0), null); // the first set never carries
});

test('carriedWeight: warm-ups neither pass on nor receive a weight', () => {
  const sets = [row(95, { isWarmup: true }), row(null), row(185), row(null, { isWarmup: true })];
  assert.equal(carriedWeight(sets, 1), null);
  assert.equal(carriedWeight(sets, 3), null);
});

test('carriedWeight: 0 (bodyweight, no added weight) is a real weight', () => {
  assert.equal(carriedWeight([row(0), row(null)], 1), 0);
});

test('carriedWeight: a set beyond last time follows the grey weight shown above it', () => {
  // last time had 3 sets at 135 (shown grey), today a 4th set was added
  const sets = [row(null), row(null), row(null), row(null)];
  assert.equal(carriedWeight(sets, 3, [135, 135, 135]), 135);
  // a typed weight above still beats an older grey one
  assert.equal(carriedWeight([row(null), row(155), row(null)], 2, [135, null]), 155);
});

test('carriedWeight: out-of-range index is safe', () => {
  assert.equal(carriedWeight([row(135)], 3), null);
});
