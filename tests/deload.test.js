import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deloadTargets } from '../src/core/deload.js';

const SETTINGS = { deloadWeightPct: 80, deloadSetFraction: 2 / 3 };
const set = (reps, weight) => ({ reps, weight, done: true, isWarmup: false });
const program = {
  id: 'p1', cycleCount: 6,
  days: [
    { id: 'U', name: 'Upper', isRest: false, exercises: [{ exerciseId: 'bench', defaultSets: 3 }, { exerciseId: 'pull-up', defaultSets: 3 }] },
    { id: 'L', name: 'Lower', isRest: false, exercises: [{ exerciseId: 'squat', defaultSets: 3 }] },
  ],
  cycleOrderOverrides: {},
};
const session = (cycle, dayId, entries, extra = {}) => ({
  id: `${cycle}-${dayId}-${extra.date ?? ''}`, programId: 'p1', cycle, dayId, date: `2026-11-${String(cycle).padStart(2, '0')}`,
  isDeload: false, inProgress: false, entries, ...extra,
});
const benchSets = (n, reps, weight) => [{ exerciseId: 'bench', sets: Array.from({ length: n }, () => set(reps, weight)) }];

test('three sets become two at 80% rounded to 5', () => {
  const t = deloadTargets(program, [session(5, 'U', benchSets(3, 8, 185))], 'U', SETTINGS);
  assert.deepEqual(t.bench, [{ reps: 8, weight: 150 }, { reps: 8, weight: 150 }]);
});

test('set counts follow ceil(n * 2/3), minimum 1', () => {
  for (const [n, expected] of [[4, 3], [1, 1], [6, 4]]) {
    const t = deloadTargets(program, [session(5, 'U', benchSets(n, 8, 185))], 'U', SETTINGS);
    assert.equal(t.bench.length, expected, `${n} sets`);
  }
});

test('deload percentage comes from settings', () => {
  const t = deloadTargets(program, [session(5, 'U', benchSets(3, 8, 185))], 'U', { ...SETTINGS, deloadWeightPct: 70 });
  assert.equal(t.bench[0].weight, 130);
});

test('day skipped last cycle falls back to last time', () => {
  const older = session(3, 'U', benchSets(3, 8, 180));
  const t = deloadTargets(program, [older], 'U', SETTINGS);
  assert.deepEqual(t.bench, [{ reps: 8, weight: 145 }, { reps: 8, weight: 145 }]);
});

test('previous cycle is matched by day id even when its order was swapped', () => {
  const p = { ...program, cycleOrderOverrides: { 5: ['L', 'U'] } };
  const sessions = [session(5, 'L', [{ exerciseId: 'squat', sets: [set(5, 300)] }]), session(5, 'U', benchSets(3, 8, 185))];
  const t = deloadTargets(p, sessions, 'U', SETTINGS);
  assert.deepEqual(t.bench, [{ reps: 8, weight: 150 }, { reps: 8, weight: 150 }]);
  assert.equal(t.squat, undefined);
});

test('previous-cycle session from a different program is not used', () => {
  const other = session(5, 'U', benchSets(3, 8, 300), { programId: 'p0', date: '2026-10-01' });
  const mine = session(5, 'U', benchSets(3, 8, 185));
  const t = deloadTargets(program, [other, mine], 'U', SETTINGS);
  assert.equal(t.bench[0].weight, 150);
});

test('exercise with no history gets no targets', () => {
  const t = deloadTargets(program, [], 'U', SETTINGS);
  assert.equal('bench' in t, false);
});

test('bodyweight exercise with no added weight keeps 0', () => {
  const t = deloadTargets(program, [session(5, 'U', [{ exerciseId: 'pull-up', sets: [set(10, 0), set(10, 0), set(10, 0)] }])], 'U', SETTINGS);
  assert.deepEqual(t['pull-up'], [{ reps: 10, weight: 0 }, { reps: 10, weight: 0 }]);
});
