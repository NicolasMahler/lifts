import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgram, cycleOrder, nextUp, advance, skip, swap, completeSession, endProgram, isDeloadCycle, replaceExercise, programDay, usesExercise } from '../src/core/program.js';

const NOW = '2026-11-29T10:00:00.000Z';
const day = (id) => ({ id, name: `Day ${id}`, isRest: false, exercises: [{ exerciseId: 'bench-press', defaultSets: 3 }] });
const makeTemplate = (cycleCount = 6, ids = ['A', 'B', 'C']) => ({ id: 't1', name: 'UL', cycleCount, days: ids.map(day) });
const advanceN = (p, n) => { for (let i = 0; i < n; i++) p = advance(p, 'done', NOW); return p; };
const ids = (t) => t.days.map(d => d.id);

test('program keeps its own copy of the template days', () => {
  const t = makeTemplate();
  const p = createProgram(t, NOW);
  t.days[0].name = 'X';
  t.days[0].exercises.push({ exerciseId: 'squat', defaultSets: 3 });
  assert.equal(p.days[0].name, 'Day A');
  assert.equal(p.days[0].exercises.length, 1);
});

test('new program starts at cycle 1, first day', () => {
  const p = createProgram(makeTemplate(), NOW);
  const n = nextUp(p);
  assert.equal(n.cycle, 1);
  assert.equal(n.dayIndex, 0);
  assert.equal(n.day.id, 'A');
  assert.equal(n.isDeload, false);
  assert.equal(p.status, 'active');
});

test('advancing past the last day wraps to the next cycle', () => {
  const p = advanceN(createProgram(makeTemplate(), NOW), 3);
  const n = nextUp(p);
  assert.equal(n.cycle, 2);
  assert.equal(n.dayIndex, 0);
  assert.equal(p.dayLog.length, 3);
});

test('final cycle is the deload', () => {
  const p = advanceN(createProgram(makeTemplate(6), NOW), 15);
  assert.equal(nextUp(p).cycle, 6);
  assert.equal(nextUp(p).isDeload, true);
});

test('deload can be turned off: every cycle is a normal one', () => {
  const p = advanceN(createProgram({ ...makeTemplate(6), deload: false }, NOW), 15);
  assert.equal(p.deload, false);
  assert.equal(nextUp(p).cycle, 6);
  assert.equal(nextUp(p).isDeload, false);
});

test('templates and programs saved before the deload option still end with a deload', () => {
  const p = createProgram(makeTemplate(6), NOW); // template has no deload field
  assert.equal(p.deload, true);
  const old = { cycleCount: 6 }; // program saved before the field existed
  assert.equal(isDeloadCycle(old, 6), true);
  assert.equal(isDeloadCycle(old, 5), false);
  assert.equal(isDeloadCycle({ cycleCount: 6, deload: false }, 6), false);
});

test('program finishes after the last day of the last cycle', () => {
  const p = advanceN(createProgram(makeTemplate(6), NOW), 18);
  assert.equal(p.status, 'finished');
  assert.equal(p.finishedAt, NOW);
  assert.equal(nextUp(p), null);
});

test('advance does not mutate its input', () => {
  const p = createProgram(makeTemplate(), NOW);
  advance(p, 'done', NOW);
  assert.equal(p.dayLog.length, 0);
  assert.equal(p.position.dayIndex, 0);
});

test('swap "This cycle only" changes this cycle and reverts next cycle', () => {
  const t = makeTemplate();
  let { program: p, template: t2 } = swap(createProgram(t, NOW), t, 'C', 'cycle');
  assert.deepEqual(cycleOrder(p, 1), ['C', 'B', 'A']);
  assert.equal(nextUp(p).day.id, 'C');
  p = advanceN(p, 3);
  assert.deepEqual(cycleOrder(p, 2), ['A', 'B', 'C']);
  assert.deepEqual(ids(t2), ['A', 'B', 'C']);
});

test('swap "Rest of this program" changes later cycles but not the template', () => {
  const t = makeTemplate();
  const { program: p, template: t2 } = swap(createProgram(t, NOW), t, 'C', 'program');
  assert.deepEqual(cycleOrder(p, 1), ['C', 'B', 'A']);
  assert.deepEqual(cycleOrder(p, 2), ['C', 'B', 'A']);
  assert.deepEqual(ids(t2), ['A', 'B', 'C']);
});

test('swap "Update template too" changes the template as well', () => {
  const t = makeTemplate();
  const { program: p, template: t2 } = swap(createProgram(t, NOW), t, 'C', 'template');
  assert.deepEqual(cycleOrder(p, 2), ['C', 'B', 'A']);
  assert.deepEqual(ids(t2), ['C', 'B', 'A']);
  assert.deepEqual(ids(t), ['A', 'B', 'C'], 'input template not mutated');
});

test('swap mid-cycle only touches positions from next-up onwards', () => {
  const t = makeTemplate(6, ['A', 'B', 'C', 'D']);
  const p = advance(createProgram(t, NOW), 'done', NOW);
  const { program } = swap(p, t, 'D', 'cycle');
  assert.deepEqual(cycleOrder(program, 1), ['A', 'D', 'C', 'B']);
});

test('cannot swap with a day earlier in the cycle', () => {
  const t = makeTemplate();
  const p = advance(createProgram(t, NOW), 'done', NOW);
  assert.throws(() => swap(p, t, 'A', 'cycle'), /later day this cycle/);
});

test('skip records a skipped outcome and changes nothing else', () => {
  const t = makeTemplate();
  const p0 = createProgram(t, NOW);
  const p = skip(p0, NOW);
  assert.equal(p.dayLog[0].outcome, 'skipped');
  assert.equal(p.dayLog[0].dayId, 'A');
  assert.deepEqual(p.days, p0.days);
  assert.deepEqual(ids(t), ['A', 'B', 'C']);
});

test('day log records the session id for done days', () => {
  const p = advance(createProgram(makeTemplate(), NOW), 'done', NOW, 's1');
  assert.deepEqual(p.dayLog[0], { cycle: 1, dayIndex: 0, dayId: 'A', outcome: 'done', sessionId: 's1' });
});

test('advancing a finished program changes nothing', () => {
  const p = advanceN(createProgram(makeTemplate(6), NOW), 18);
  const again = advance(p, 'done', '2027-01-01T00:00:00.000Z');
  assert.equal(again, p);
});

const sess = (cycle, dayId, sets = []) => ({ id: 'w1', cycle, dayId, inProgress: true, entries: [{ exerciseId: 'bench-press', sets }] });
const ticked = { reps: 8, weight: 185, done: true, isWarmup: false };

test('finishing the next-up workout advances the program', () => {
  const p = createProgram(makeTemplate(), NOW);
  const next = completeSession(p, sess(1, 'A'), NOW);
  assert.equal(nextUp(next).day.id, 'B');
  assert.equal(next.dayLog[0].sessionId, 'w1');
});

test('finishing a workout that is not next up leaves the program alone', () => {
  const p = advance(createProgram(makeTemplate(), NOW), 'done', NOW);
  assert.equal(completeSession(p, sess(1, 'A'), NOW), p);
});

test('ending a program keeps an in-progress workout that has ticked sets', () => {
  const p = createProgram(makeTemplate(), NOW);
  const { program, keepSession, dropSessionId } = endProgram(p, sess(1, 'A', [ticked]), NOW);
  assert.equal(program.status, 'finished');
  assert.equal(program.dayLog[0].sessionId, 'w1');
  assert.equal(keepSession.inProgress, false);
  assert.equal(dropSessionId, null);
});

test('ending a program drops an in-progress workout with nothing ticked', () => {
  const p = createProgram(makeTemplate(), NOW);
  const { program, keepSession, dropSessionId } = endProgram(p, sess(1, 'A', [{ ...ticked, done: false }]), NOW);
  assert.equal(program.status, 'finished');
  assert.equal(program.dayLog.length, 0);
  assert.equal(keepSession, null);
  assert.equal(dropSessionId, 'w1');
});

test('ending a program with no workout in progress just finishes it', () => {
  const { program, keepSession, dropSessionId } = endProgram(createProgram(makeTemplate(), NOW), null, NOW);
  assert.equal(program.status, 'finished');
  assert.equal(program.finishedAt, NOW);
  assert.equal(keepSession, null);
  assert.equal(dropSessionId, null);
});

test('ending a program drops empty rows from the kept workout, like Finish does', () => {
  const blank = { reps: null, weight: null, done: false, isWarmup: false };
  const s = { id: 'w1', cycle: 1, dayId: 'A', inProgress: true, entries: [
    { exerciseId: 'bench-press', sets: [ticked, blank] },
    { exerciseId: 'squat', sets: [blank] },
  ] };
  const { keepSession } = endProgram(createProgram(makeTemplate(), NOW), s, NOW);
  assert.deepEqual(keepSession.entries, [{ exerciseId: 'bench-press', sets: [ticked] }]);
});

// --- replacing an exercise for this cycle / the rest of the program ---
const exDay = (id, exs) => ({ id, name: `Day ${id}`, isRest: false, exercises: exs.map(([exerciseId, defaultSets = 3]) => ({ exerciseId, defaultSets })) });
const twoUpper = () => createProgram({ id: 't2', name: 'UU', cycleCount: 4, days: [exDay('U1', [['bench', 4], ['row']]), exDay('U2', [['incline'], ['bench']])] }, NOW);
const exIds = (d) => d.exercises.map(x => x.exerciseId);

test('replaceExercise cycle: every day of that cycle uses the new exercise, keeping its sets', () => {
  const p = replaceExercise(twoUpper(), { from: 'bench', to: 'db-bench', scope: 'cycle', cycle: 1 });
  assert.deepEqual(exIds(programDay(p, 1, 'U1')), ['db-bench', 'row']);
  assert.equal(programDay(p, 1, 'U1').exercises[0].defaultSets, 4);
  assert.deepEqual(exIds(programDay(p, 1, 'U2')), ['incline', 'db-bench']);
  // next cycle is back to normal, and the program's own days are untouched
  assert.deepEqual(exIds(programDay(p, 2, 'U1')), ['bench', 'row']);
  assert.deepEqual(exIds(p.days[0]), ['bench', 'row']);
});

test('nextUp shows the cycle replacement', () => {
  let p = replaceExercise(twoUpper(), { from: 'bench', to: 'db-bench', scope: 'cycle', cycle: 1 });
  p = advance(p, 'done', NOW);
  assert.deepEqual(exIds(nextUp(p).day), ['incline', 'db-bench']);
});

test('replaceExercise program: every day for the rest of the program', () => {
  const p = replaceExercise(twoUpper(), { from: 'bench', to: 'db-bench', scope: 'program', cycle: 1 });
  for (const c of [1, 2, 4]) {
    assert.deepEqual(exIds(programDay(p, c, 'U1')), ['db-bench', 'row']);
    assert.deepEqual(exIds(programDay(p, c, 'U2')), ['incline', 'db-bench']);
  }
});

test('replaceExercise: a day that already has the new exercise drops the old one (no duplicates)', () => {
  const p0 = createProgram({ id: 't3', name: 'X', cycleCount: 4, days: [exDay('A', [['bench'], ['db-bench']])] }, NOW);
  for (const scope of ['cycle', 'program']) {
    const p = replaceExercise(p0, { from: 'bench', to: 'db-bench', scope, cycle: 1 });
    assert.deepEqual(exIds(programDay(p, 1, 'A')), ['db-bench']);
  }
});

test('replaceExercise cycle: repeated replaces end on the last pick; replacing back undoes it', () => {
  let p = replaceExercise(twoUpper(), { from: 'bench', to: 'db-bench', scope: 'cycle', cycle: 1 });
  p = replaceExercise(p, { from: 'db-bench', to: 'cable-fly', scope: 'cycle', cycle: 1 });
  assert.deepEqual(exIds(programDay(p, 1, 'U2')), ['incline', 'cable-fly']);
  p = replaceExercise(p, { from: 'cable-fly', to: 'bench', scope: 'cycle', cycle: 1 });
  assert.deepEqual(exIds(programDay(p, 1, 'U2')), ['incline', 'bench']);
  p = replaceExercise(p, { from: 'bench', to: 'db-bench', scope: 'cycle', cycle: 1 });
  assert.deepEqual(exIds(programDay(p, 1, 'U2')), ['incline', 'db-bench']);
});

test('replaceExercise program: earlier cycle swaps do not override the new days', () => {
  let p = replaceExercise(twoUpper(), { from: 'bench', to: 'db-bench', scope: 'cycle', cycle: 1 });
  p = replaceExercise(p, { from: 'row', to: 'bench', scope: 'program', cycle: 1 });
  // U1 was [bench, row]; it already has bench, so row is dropped rather than doubled, and the
  // old cycle swap of bench no longer hides the bench just picked
  assert.deepEqual(exIds(programDay(p, 1, 'U1')), ['bench']);
  // a swap into the replaced exercise now points at the new one
  let q = replaceExercise(twoUpper(), { from: 'bench', to: 'db-bench', scope: 'cycle', cycle: 1 });
  q = replaceExercise(q, { from: 'db-bench', to: 'cable-fly', scope: 'program', cycle: 1 });
  assert.deepEqual(exIds(programDay(q, 1, 'U2')), ['incline', 'cable-fly']);
});

test('usesExercise: looks at the days as they are this cycle', () => {
  const p = replaceExercise(twoUpper(), { from: 'bench', to: 'db-bench', scope: 'cycle', cycle: 1 });
  assert.equal(usesExercise(p, 'db-bench', 1), true);
  assert.equal(usesExercise(p, 'db-bench', 2), false);
  assert.equal(usesExercise(p, 'bench', 2), true);
});

test('programDay: programs saved before replacements existed work as before', () => {
  const p = twoUpper();
  delete p.exerciseSwaps;
  assert.deepEqual(exIds(programDay(p, 1, 'U1')), ['bench', 'row']);
  assert.equal(programDay(p, 1, 'nope'), undefined);
});

test('usesExercise: whether any program day has it', () => {
  assert.equal(usesExercise(twoUpper(), 'bench', 1), true);
  assert.equal(usesExercise(twoUpper(), 'squat', 1), false);
});
