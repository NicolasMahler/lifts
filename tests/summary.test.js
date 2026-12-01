import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workoutSummary, setChange } from '../src/core/summary.js';

const bench = { id: 'bench', isBodyweight: false };
const row = { id: 'row', isBodyweight: false };
const exercisesById = { bench, row };
const set = (reps, weight, extra = {}) => ({ reps, weight, done: true, isWarmup: false, ...extra });
const sess = (id, date, entries, extra = {}) => ({ id, date, programId: 'p', dayId: 'up2', cycle: 1, isDeload: false, inProgress: false, entries, ...extra });
const at = (hm) => `2026-11-30T${hm}:00.000Z`;

const earlier = sess('a', '2026-11-19T19:00:00.000Z', [
  { exerciseId: 'bench', sets: [set(5, 225, { doneAt: '2026-11-19T18:00:00.000Z' }), set(5, 225, { doneAt: '2026-11-19T18:10:00.000Z' })] },
  { exerciseId: 'row', sets: [set(7, 165, { doneAt: '2026-11-19T18:30:00.000Z' })] },
]);
const otherDay = sess('b', '2026-11-25T19:00:00.000Z', [{ exerciseId: 'row', sets: [set(8, 160)] }], { dayId: 'low' });
const today = sess('c', at('19:10'), [
  { exerciseId: 'bench', sets: [set(10, 95, { isWarmup: true, doneAt: at('18:12') }), set(5, 235, { doneAt: at('18:20') }), set(5, 225, { doneAt: at('18:30') })] },
  { exerciseId: 'row', sets: [set(8, 165, { doneAt: at('18:50') }), set(8, 165, { done: false })] },
]);

test('summary: time, volume and working sets', () => {
  const s = workoutSummary({ session: today, sessions: [earlier, otherDay, today], exercisesById });
  assert.equal(s.length, 38);
  assert.equal(s.volume, 5 * 235 + 5 * 225 + 8 * 165);
  assert.equal(s.sets, 3); // warm-up and the unticked set don't count
});

test('summary compares with the last time this day was done', () => {
  const s = workoutSummary({ session: today, sessions: [earlier, otherDay, today], exercisesById });
  assert.equal(s.previous.date, earlier.date);
  assert.equal(s.previous.volumePct, Math.round(((3620 - 3405) / 3405) * 100)); // 3405 = 5·225·2 + 7·165
  assert.equal(s.previous.lengthDiff, 38 - 30);
  // first time on this day: nothing to compare with
  assert.equal(workoutSummary({ session: today, sessions: [otherDay, today], exercisesById }).previous, null);
});

test('summary lists new records and each exercise best set against last time', () => {
  const s = workoutSummary({ session: today, sessions: [earlier, otherDay, today], exercisesById });
  assert.deepEqual(s.records.map(r => [r.exerciseId, r.set.weight, r.set.reps]), [['bench', 235, 5], ['row', 165, 8]]);
  // Last time for each exercise is its latest earlier workout, any day: row's is the other day's 160 × 8.
  assert.deepEqual(s.bests.map(b => [b.exerciseId, b.set.weight, b.set.reps, b.change]), [
    ['bench', 235, 5, '+10 lb'],
    ['row', 165, 8, '+5 lb'],
  ]);
});

test('a deload workout shows no records', () => {
  const d = { ...today, id: 'd', isDeload: true };
  assert.deepEqual(workoutSummary({ session: d, sessions: [earlier, otherDay, d], exercisesById }).records, []);
});

test('set change: weight first, then reps', () => {
  const ex = bench;
  assert.equal(setChange(set(5, 235), set(5, 225), ex), '+10 lb');
  assert.equal(setChange(set(5, 220), set(5, 225), ex), '−5 lb');
  assert.equal(setChange(set(6, 225), set(5, 225), ex), '+1 rep');
  assert.equal(setChange(set(3, 225), set(5, 225), ex), '−2 reps');
  assert.equal(setChange(set(5, 225), set(5, 225), ex), 'same');
  assert.equal(setChange(set(5, 225), null, ex), null);
  assert.equal(setChange(set(5, 227.5), set(5, 225), ex), '+2.5 lb');
  // bodyweight exercises compare the added weight, so a change in bodyweight isn't progress
  const pullup = { id: 'pullup', isBodyweight: true };
  assert.equal(setChange(set(8, 25, { bodyweightAtTime: 182 }), set(8, 25, { bodyweightAtTime: 180 }), pullup), 'same');
  assert.equal(setChange(set(8, 30, { bodyweightAtTime: 182 }), set(8, 25, { bodyweightAtTime: 180 }), pullup), '+5 lb');
});
