import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastTime, prFlags, lastDayVolume } from '../src/core/history.js';

const bench = { id: 'bench', primaryMuscle: 'Chest', secondaryMuscles: [], isBodyweight: false };
const set = (reps, weight, extra = {}) => ({ reps, weight, done: true, isWarmup: false, ...extra });
const session = (id, date, sets, extra = {}) => ({
  id, date, isDeload: false, inProgress: false, entries: [{ exerciseId: 'bench', sets }], ...extra,
});

test('last time returns the most recent session sets', () => {
  const s = [session('a', '2026-11-01', [set(8, 185)]), session('b', '2026-11-08', [set(8, 190)])];
  assert.deepEqual(lastTime(s, 'bench'), [set(8, 190)]);
});

test('last time ignores deload sessions', () => {
  const s = [session('a', '2026-11-01', [set(8, 185)]), session('b', '2026-11-08', [set(8, 150)], { isDeload: true })];
  assert.deepEqual(lastTime(s, 'bench'), [set(8, 185)]);
});

test('last time ignores in-progress sessions', () => {
  const s = [session('a', '2026-11-01', [set(8, 185)]), session('b', '2026-11-08', [set(8, 190)], { inProgress: true })];
  assert.deepEqual(lastTime(s, 'bench'), [set(8, 185)]);
});

test('last time skips sessions whose sets were never ticked', () => {
  const s = [session('a', '2026-11-01', [set(8, 185)]), session('b', '2026-11-08', [set(8, 190, { done: false })])];
  assert.deepEqual(lastTime(s, 'bench'), [set(8, 185)]);
});

test('last time leaves out warm-ups', () => {
  const s = [session('a', '2026-11-01', [set(10, 95, { isWarmup: true }), set(8, 185)])];
  assert.deepEqual(lastTime(s, 'bench'), [set(8, 185)]);
});

test('last time honours excludeSessionId', () => {
  const s = [session('a', '2026-11-01', [set(8, 185)]), session('b', '2026-11-08', [set(8, 190)])];
  assert.deepEqual(lastTime(s, 'bench', { excludeSessionId: 'b' }), [set(8, 185)]);
});

test('last time is empty with no history', () => {
  assert.deepEqual(lastTime([], 'bench'), []);
});

test('heavier set at same reps is a PR on both measures', () => {
  assert.deepEqual(prFlags(set(8, 195), bench, [session('a', '2026-11-01', [set(8, 190)])]), { e1rm: true, weight: true, reps: true });
});

test('a tie is not a PR', () => {
  assert.deepEqual(prFlags(set(8, 190), bench, [session('a', '2026-11-01', [set(8, 190)])]), { e1rm: false, weight: false, reps: false });
});

test('more reps than ever at this weight or heavier is a rep PR, even with a lower e1rm', () => {
  assert.deepEqual(prFlags(set(12, 150), bench, [session('a', '2026-11-01', [set(8, 190)])]), { e1rm: false, weight: false, reps: true });
});

test('fewer reps at a weight already done for more is not a PR', () => {
  assert.deepEqual(prFlags(set(10, 150), bench, [session('a', '2026-11-01', [set(12, 150)])]), { e1rm: false, weight: false, reps: false });
  assert.deepEqual(prFlags(set(10, 150), bench, [session('a', '2026-11-01', [set(10, 160)])]), { e1rm: false, weight: false, reps: false });
});

test('rep PRs count past 12 reps, where e1rm is not estimated', () => {
  const prior = [session('a', '2026-11-01', [set(12, 7.5), set(8, 7.5)])];
  assert.deepEqual(prFlags(set(14, 7.5), bench, prior), { e1rm: false, weight: false, reps: true });
});

test('a set beaten by an earlier one today (as heavy, as many reps) is not a PR, even past the e1rm range', () => {
  // the owner's cable raise: 7.5 x 14 then 7.5 x 10; the 10 out-estimates past sets but not the 14 before it
  const prior = [session('a', '2026-11-01', [set(8, 7.5)])];
  assert.deepEqual(prFlags(set(10, 7.5), bench, prior, { earlierSets: [set(14, 7.5)] }), { e1rm: false, weight: false, reps: false });
});

test('no prior history means no PR', () => {
  assert.deepEqual(prFlags(set(8, 190), bench, []), { e1rm: false, weight: false, reps: false });
});

test('warm-up or unticked sets are never PRs', () => {
  const prior = [session('a', '2026-11-01', [set(8, 100)])];
  assert.deepEqual(prFlags(set(8, 200, { isWarmup: true }), bench, prior), { e1rm: false, weight: false, reps: false });
  assert.deepEqual(prFlags(set(8, 200, { done: false }), bench, prior), { e1rm: false, weight: false, reps: false });
});

test('deload sessions do not count as prior bests', () => {
  const prior = [session('a', '2026-11-01', [set(8, 185)]), session('b', '2026-11-08', [set(8, 300)], { isDeload: true })];
  assert.deepEqual(prFlags(set(8, 190), bench, prior), { e1rm: true, weight: true, reps: true });
});

test('earlier sets in the same workout count as prior bests', () => {
  const prior = [session('a', '2026-11-01', [set(8, 190)])];
  assert.deepEqual(prFlags(set(8, 195), bench, prior, { earlierSets: [set(8, 195)] }), { e1rm: false, weight: false, reps: false });
  assert.deepEqual(prFlags(set(8, 195), bench, prior, { earlierSets: [set(8, 200)] }), { e1rm: false, weight: false, reps: false });
  assert.deepEqual(prFlags(set(8, 200), bench, prior, { earlierSets: [set(8, 195)] }), { e1rm: true, weight: true, reps: true });
});

test('first ever session never shows PRs, even beating its own earlier sets', () => {
  assert.deepEqual(prFlags(set(8, 200), bench, [], { earlierSets: [set(8, 195)] }), { e1rm: false, weight: false, reps: false });
});

test('last note: the most recent note left on that exercise', async () => {
  const { lastNote } = await import('../src/core/history.js');
  const sess = (id, date, entries, extra = {}) => ({ id, date, entries, ...extra });
  const sessions = [
    sess('a', '2026-11-01T10:00:00Z', [{ exerciseId: 'row', sets: [], note: 'Seat at 4' }]),
    sess('b', '2026-11-08T10:00:00Z', [{ exerciseId: 'row', sets: [] }]),                 // no note this time
    sess('c', '2026-11-10T10:00:00Z', [{ exerciseId: 'row', sets: [], note: '   ' }]),     // blank doesn't count
    sess('d', '2026-11-05T10:00:00Z', [{ exerciseId: 'bench', sets: [], note: 'Pause on chest' }]),
    sess('e', '2026-11-12T10:00:00Z', [{ exerciseId: 'row', sets: [], note: 'live one' }], { inProgress: true }),
  ];
  assert.equal(lastNote(sessions, 'row', { excludeSessionId: 'e' }), 'Seat at 4');
  assert.equal(lastNote(sessions, 'bench'), 'Pause on chest');
  assert.equal(lastNote(sessions, 'squat'), null);
  assert.equal(lastNote([sess('x', '2026-11-01T10:00:00Z', [{ exerciseId: 'row', sets: [], note: ' Seat at 5 ' }])], 'row'), 'Seat at 5');
});

test('last note: a note removed with × stops older notes carrying on', async () => {
  const { lastNote } = await import('../src/core/history.js');
  const sess = (id, date, entries) => ({ id, date, entries });
  const sessions = [
    sess('a', '2026-11-01T10:00:00Z', [{ exerciseId: 'row', sets: [], note: 'Seat at 4' }]),
    sess('b', '2026-11-08T10:00:00Z', [{ exerciseId: 'row', sets: [], note: '' }]),   // removed with ×
    sess('c', '2026-11-10T10:00:00Z', [{ exerciseId: 'row', sets: [] }]),             // no note that time
  ];
  assert.equal(lastNote(sessions, 'row'), null);
  // a newer note after the removal shows again
  assert.equal(lastNote([...sessions, sess('d', '2026-11-12T10:00:00Z', [{ exerciseId: 'row', sets: [], note: 'Seat at 5' }])], 'row'), 'Seat at 5');
  // the removal only hides notes older than it
  assert.equal(lastNote([sessions[1], sess('e', '2026-11-20T10:00:00Z', [{ exerciseId: 'row', sets: [], note: 'Seat at 3' }])], 'row'), 'Seat at 3');
});

test('last time on a day: that day comes first, then anywhere', () => {
  const s = [
    session('d1', '2026-11-01', [set(5, 225)], { dayId: 'heavy' }),
    session('d3', '2026-11-03', [set(10, 155)], { dayId: 'light' }),
  ];
  assert.deepEqual(lastTime(s, 'bench', { dayId: 'heavy' }), [set(5, 225)]);
  assert.deepEqual(lastTime(s, 'bench', { dayId: 'light' }), [set(10, 155)]);
  assert.deepEqual(lastTime(s, 'bench', { dayId: 'new-day' }), [set(10, 155)]); // not done on it yet
  assert.deepEqual(lastTime(s, 'bench'), [set(10, 155)]);
});

test('lastDayVolume: the latest finished workout of that day, any program, deload included', () => {
  const byId = { bench };
  const s = [
    session('a', '2026-11-01', [set(8, 100)], { dayId: 'D1', programId: 'p1' }),
    session('b', '2026-11-08', [set(5, 100)], { dayId: 'D1', programId: 'p2', isDeload: true }),
    session('c', '2026-11-10', [set(10, 100)], { dayId: 'D1', inProgress: true }),
    session('d', '2026-11-09', [set(1, 100)], { dayId: 'D2' }),
  ];
  assert.equal(lastDayVolume(s, 'D1', byId), 500);
  assert.equal(lastDayVolume(s, 'D3', byId), null);
});
