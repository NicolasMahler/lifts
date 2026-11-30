import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exerciseSeries, muscleSeries, workoutSeries, exercisesWithData, musclesWithData, exerciseMetrics } from '../src/core/stats.js';

const bench = { id: 'bench', primaryMuscle: 'Chest', secondaryMuscles: ['Triceps'], isBodyweight: false };
const byId = { bench };
const set = (reps, weight, extra = {}) => ({ reps, weight, done: true, isWarmup: false, ...extra });
const session = (id, date, sets, extra = {}) => ({
  id, programId: 'p1', cycle: 1, dayId: 'U', date, isDeload: false, inProgress: false,
  entries: [{ exerciseId: 'bench', sets }], ...extra,
});

test('exercise series has one point per completed session, in date order', () => {
  const s = [session('b', '2026-11-08', [set(5, 200), set(8, 160)]), session('a', '2026-11-01', [set(8, 185)])];
  const series = exerciseSeries(s, 'bench', byId);
  assert.equal(series.length, 2);
  assert.equal(series[0].sessionId, 'a');
  assert.equal(series[1].topWeight, 200);
  assert.ok(Math.abs(series[1].e1rm - 233.333) < 0.01);
  assert.equal(series[1].volume, 2280);
});

test('exercise series skips in-progress and warm-up-only sessions', () => {
  const s = [
    session('a', '2026-11-01', [set(8, 185)]),
    session('b', '2026-11-08', [set(8, 190)], { inProgress: true }),
    session('c', '2026-11-09', [set(10, 95, { isWarmup: true })]),
  ];
  assert.deepEqual(exerciseSeries(s, 'bench', byId).map(p => p.sessionId), ['a']);
});

test('exercise series marks deload points', () => {
  const s = [session('a', '2026-11-01', [set(8, 150)], { isDeload: true })];
  assert.equal(exerciseSeries(s, 'bench', byId)[0].isDeload, true);
});

test('muscle series has one point per program cycle, deload flagged', () => {
  const programs = [{ id: 'p1', name: 'UL', cycleCount: 6, startedAt: '2026-10-01' }];
  const s = [
    session('a', '2026-11-01', [set(8, 185)], { cycle: 1 }),
    session('b', '2026-11-02', [set(8, 185)], { cycle: 1 }),
    session('c', '2026-12-01', [set(8, 150)], { cycle: 6, isDeload: true }),
  ];
  const series = muscleSeries(s, programs, byId, 'Chest');
  assert.deepEqual(series.map(p => p.label), ['UL C1', 'UL C6']);
  assert.equal(series[0].volume, 2960);
  assert.equal(series[1].isDeload, true);
  assert.equal(muscleSeries(s, programs, byId, 'Triceps')[0].volume, 1480);
});

test('muscle series: a program without deload has no deload point', () => {
  const programs = [{ id: 'p1', name: 'UL', cycleCount: 6, deload: false, startedAt: '2026-10-01' }];
  const s = [session('c', '2026-12-01', [set(8, 185)], { cycle: 6 })];
  assert.equal(muscleSeries(s, programs, byId, 'Chest')[0].isDeload, false);
});

test('muscle series orders programs by start date', () => {
  const programs = [
    { id: 'p2', name: 'B', cycleCount: 6, startedAt: '2026-12-01' },
    { id: 'p1', name: 'A', cycleCount: 6, startedAt: '2026-10-01' },
  ];
  const s = [session('x', '2026-12-02', [set(8, 185)], { programId: 'p2' }), session('y', '2026-10-02', [set(8, 185)])];
  assert.deepEqual(muscleSeries(s, programs, byId, 'Chest').map(p => p.label), ['A C1', 'B C1']);
});

test('workout series gives volume per completed session by date', () => {
  const s = [session('b', '2026-11-08', [set(8, 190)]), session('a', '2026-11-01', [set(8, 185)]), session('c', '2026-11-09', [set(1, 1)], { inProgress: true })];
  assert.deepEqual(workoutSeries(s, byId).map(p => [p.sessionId, p.volume]), [['a', 1480], ['b', 1520]]);
});

const row = { id: 'row', name: 'Row', primaryMuscle: 'Lats/Upper Back', secondaryMuscles: ['Biceps'], isBodyweight: false };
const curl = { id: 'curl', name: 'Curl', primaryMuscle: 'Biceps', secondaryMuscles: [], isBodyweight: false };
const all = { bench, row, curl };

test('only exercises with logged working sets are offered, sorted by name', () => {
  const s = [
    session('a', '2026-11-01', [set(8, 185)]),
    { ...session('b', '2026-11-02', []), entries: [{ exerciseId: 'row', sets: [set(10, 95, { isWarmup: true })] }] },
    { ...session('c', '2026-11-03', []), entries: [{ exerciseId: 'curl', sets: [set(10, 30, { done: false })] }] },
  ];
  assert.deepEqual(exercisesWithData(s, Object.values(all)).map(e => e.id), ['bench']);
});

test('in-progress sessions do not count as data', () => {
  const s = [session('a', '2026-11-01', [set(8, 185)], { inProgress: true })];
  assert.deepEqual(exercisesWithData(s, Object.values(all)), []);
});

test('only muscles with volume are offered, in the standard muscle order', () => {
  const s = [session('a', '2026-11-01', [set(8, 185)])];
  assert.deepEqual(musclesWithData(s, all), ['Chest', 'Triceps']);
});

test('no workouts means no muscles to offer', () => {
  assert.deepEqual(musclesWithData([], all), []);
});

test('an exercise only ever done for more than 12 reps has no Est. 1RM to show', () => {
  const s = [session('a', '2026-11-01', [set(15, 70)]), session('b', '2026-11-05', [set(15, 75)])];
  assert.deepEqual(exerciseMetrics(exerciseSeries(s, 'bench', byId)), ['topWeight', 'volume']);
});

test('Est. 1RM is offered as soon as one session has a set of 1-12 reps', () => {
  const s = [session('a', '2026-11-01', [set(15, 70)]), session('b', '2026-11-05', [set(10, 80)])];
  assert.deepEqual(exerciseMetrics(exerciseSeries(s, 'bench', byId)), ['e1rm', 'topWeight', 'volume']);
});
