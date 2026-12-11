import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSession, carriedWeight, spotlight, replaceEntry, repsAt, followGhosts } from '../src/core/session.js';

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

// --- spotlight: which set is "now" in a live workout ---
const S = (done, isWarmup = false) => ({ reps: null, weight: null, isWarmup, done });

test('spotlight: start of a workout is the first set of the first exercise', () => {
  assert.deepEqual(spotlight([{ sets: [S(0), S(0)] }, { sets: [S(0)] }]), { entry: 0, set: 0 });
});

test('spotlight: the set after the last one ticked', () => {
  assert.deepEqual(spotlight([{ sets: [S(1), S(1), S(0)] }, { sets: [S(0)] }]), { entry: 0, set: 2 });
});

test('spotlight: a skipped set does not hold it back once you log the next exercise', () => {
  const entries = [{ sets: [S(1), S(0), S(0)] }, { sets: [S(1), S(0)] }];
  assert.deepEqual(spotlight(entries), { entry: 1, set: 1 });
});

test('spotlight: finishing an exercise moves to the next one', () => {
  assert.deepEqual(spotlight([{ sets: [S(1), S(1)] }, { sets: [S(0), S(0)] }]), { entry: 1, set: 0 });
});

test('spotlight: a warm-up added above logged sets does not take it', () => {
  // warm-up spliced in at the top after sets 1 and 2 were ticked
  assert.deepEqual(spotlight([{ sets: [S(0, true), S(1), S(1), S(0)] }]), { entry: 0, set: 3 });
});

test('spotlight: once everything after is done, skipped sets get it', () => {
  assert.deepEqual(spotlight([{ sets: [S(1), S(0), S(1)] }, { sets: [S(1)] }]), { entry: 0, set: 1 });
});

test('spotlight: all done → none', () => {
  assert.equal(spotlight([{ sets: [S(1)] }]), null);
  assert.equal(spotlight([]), null);
});

import { restoreSet } from '../src/core/session.js';

test('undo puts a deleted set back at its old place, or at the end if the list got shorter', () => {
  const a = { reps: 5 }, b = { reps: 6 }, gone = { reps: 7 };
  const entries = [{ exerciseId: 'x', sets: [a, b] }, { exerciseId: 'y', sets: [a] }];
  assert.deepEqual(restoreSet(entries, { exerciseId: 'x', index: 1, set: gone })[0].sets, [a, gone, b]);
  assert.deepEqual(restoreSet(entries, { exerciseId: 'x', index: 9, set: gone })[0].sets, [a, b, gone]);
  assert.equal(restoreSet(entries, { exerciseId: 'x', index: 0, set: gone })[1], entries[1]); // others untouched
  assert.equal(restoreSet(entries, { exerciseId: 'nope', index: 0, set: gone }), null);       // exercise removed since
});

test('workout length runs from the first tick to the last', async () => {
  const { workoutLength, fmtLength } = await import('../src/core/session.js');
  const at = (hm) => `2026-11-30T${hm}:00.000Z`;
  const s = { entries: [
    { sets: [{ done: true, doneAt: at('18:40') }, { done: true, doneAt: at('18:12') }] },
    { sets: [{ done: false }, { done: true, doneAt: at('19:10') }] },
  ] };
  assert.equal(workoutLength(s), 58);
  // no stamps (logged before tick times were kept), or just one tick: no length
  assert.equal(workoutLength({ entries: [{ sets: [{ done: true }] }] }), null);
  assert.equal(workoutLength({ entries: [{ sets: [{ done: true, doneAt: at('18:00') }] }] }), null);
  // a stamp left on a set that was later unticked doesn't count
  assert.equal(workoutLength({ entries: [{ sets: [{ done: true, doneAt: at('18:00') }, { done: false, doneAt: at('20:00') }, { done: true, doneAt: at('18:30') }] }] }), 30);
  // left and resumed the next day: the overnight gap doesn't count
  const resumed = { entries: [{ sets: [
    { done: true, doneAt: at('18:00') }, { done: true, doneAt: at('18:20') },
    { done: true, doneAt: '2026-12-01T08:00:00.000Z' }, { done: true, doneAt: '2026-12-01T08:25:00.000Z' },
  ] }] };
  assert.equal(workoutLength(resumed), 45);
  assert.equal(fmtLength(58), '58 min');
  assert.equal(fmtLength(0), '0 min');
  assert.equal(fmtLength(60), '1 h 00');
  assert.equal(fmtLength(72), '1 h 12');
  assert.equal(fmtLength(125), '2 h 05');
});

// --- replaceEntry: swap an exercise in a live workout ---
const W = (done = false, isWarmup = false) => ({ reps: done ? 8 : null, weight: done ? 135 : null, isWarmup, done });

test('replaceEntry: new exercise, same number of working sets, all empty', () => {
  const e = replaceEntry({ exerciseId: 'bench', sets: [W(true, true), W(true), W(), W()], note: 'grip wide' }, 'db-bench');
  assert.equal(e.exerciseId, 'db-bench');
  assert.equal(e.sets.length, 3);                       // 3 working sets; the warm-up isn't carried over
  assert.ok(e.sets.every(s => !s.done && s.reps == null && s.weight == null && !s.isWarmup));
  assert.equal(e.note, undefined);                      // a note was about the old exercise
});

test('replaceEntry: at least one set', () => {
  assert.equal(replaceEntry({ exerciseId: 'a', sets: [] }, 'b').sets.length, 1);
  assert.equal(replaceEntry({ exerciseId: 'a', sets: [W(false, true)] }, 'b').sets.length, 1);
});

// --- followGhosts / repsAt: grey numbers follow a changed weight ---
const g = (weight, reps) => ({ weight, reps });
const r = (weight, extra = {}) => ({ reps: null, weight, isWarmup: false, done: false, ...extra });

test('repsAt: Epley, same estimated max, rounded down', () => {
  assert.equal(repsAt(g(185, 8), 195), 6);
  assert.equal(repsAt(g(185, 8), 175), 10);
  assert.equal(repsAt(g(185, 8), 185), 8);
});

test('repsAt: at most 3 reps either way, never below 1', () => {
  assert.equal(repsAt(g(7.5, 12), 10), 9);   // the formula says 1
  assert.equal(repsAt(g(100, 5), 50), 8);    // the formula says 20
  assert.equal(repsAt(g(100, 2), 200), 1);
});

test('repsAt: leaves reps alone outside 1–12 reps or with no weight', () => {
  assert.equal(repsAt(g(7.5, 14), 10), 14);
  assert.equal(repsAt(g(0, 8), 10), 8);
  assert.equal(repsAt(g(185, null), 195), null);
});

test('followGhosts: straight sets follow a changed weight, reps too', () => {
  const base = [g(185, 8), g(185, 8), g(185, 8)];
  assert.deepEqual(followGhosts([r(195), r(null), r(null)], base), [g(195, 6), g(195, 6), g(195, 6)]);
});

test('followGhosts: a ramp shifts by the same amount', () => {
  const base = [g(135, 10), g(155, 8), g(175, 6)];
  assert.deepEqual(followGhosts([r(145), r(null), r(null)], base).map(x => x.weight), [145, 165, 185]);
});

test('followGhosts: unchanged weight, no typed weight, or a later typed set back on plan', () => {
  const base = [g(185, 8), g(185, 8), g(185, 8)];
  assert.deepEqual(followGhosts([r(185), r(null), r(null)], base), base);
  assert.deepEqual(followGhosts([r(null), r(null), r(null)], base), base);
  assert.deepEqual(followGhosts([r(195), r(185), r(null)], base), [g(195, 6), g(185, 8), g(185, 8)]);
});

test('followGhosts: warm-ups and rows without last time are left alone; reps can stay put', () => {
  const sets = [r(45, { isWarmup: true }), r(195), r(null), r(null)];
  const base = [null, g(185, 8), g(185, 8), null];
  assert.deepEqual(followGhosts(sets, base), [null, g(195, 6), g(195, 6), null]);
  assert.deepEqual(followGhosts(sets, base, { adjustReps: false }), [null, g(195, 8), g(195, 8), null]);
});
