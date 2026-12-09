import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgram, cycleOrder, nextUp, advance, skip, swap, completeSession, endProgram, isDeloadCycle, programDay, dayHasExercise, replaceInProgram, replaceInTemplate, removeFromProgram, removeFromTemplate, editProgramDays, dayNameOf, totalPositions } from '../src/core/program.js';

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
  assert.deepEqual(p.dayLog[0], { cycle: 1, dayIndex: 0, dayId: 'A', outcome: 'done', at: NOW, sessionId: 's1' });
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

// --- replacing an exercise for this program / its template (same day only) ---
const exDay = (id, exs) => ({ id, name: `Day ${id}`, isRest: false, exercises: exs.map(([exerciseId, defaultSets = 3]) => ({ exerciseId, defaultSets })) });
const uuTemplate = () => ({ id: 't2', name: 'UU', cycleCount: 4, days: [exDay('U1', [['bench', 4], ['row']]), exDay('U2', [['incline'], ['bench']])] });
const exIds = (d) => d.exercises.map(x => x.exerciseId);

test('replaceInProgram: only that day, every remaining cycle, keeping its sets', () => {
  const p = replaceInProgram(createProgram(uuTemplate(), NOW), { dayId: 'U1', from: 'bench', to: 'db-bench' });
  for (const c of [1, 2, 4]) {
    assert.deepEqual(exIds(programDay(p, c, 'U1')), ['db-bench', 'row']);
    assert.deepEqual(exIds(programDay(p, c, 'U2')), ['incline', 'bench']); // other day untouched
  }
  assert.equal(programDay(p, 1, 'U1').exercises[0].defaultSets, 4);
});

test('replaceInTemplate: the same day of the template (future programs)', () => {
  const t = replaceInTemplate(uuTemplate(), { dayId: 'U1', from: 'bench', to: 'db-bench' });
  assert.deepEqual(exIds(t.days[0]), ['db-bench', 'row']);
  assert.deepEqual(exIds(t.days[1]), ['incline', 'bench']);
  assert.deepEqual(exIds(createProgram(t, NOW).days[0]), ['db-bench', 'row']);
});

test('replace: a day that already has the new exercise drops the old one (no duplicates)', () => {
  const p = createProgram({ id: 't3', name: 'X', cycleCount: 4, days: [exDay('A', [['bench'], ['db-bench']])] }, NOW);
  assert.deepEqual(exIds(replaceInProgram(p, { dayId: 'A', from: 'bench', to: 'db-bench' }).days[0]), ['db-bench']);
});

test('removeFromProgram: off that day for every remaining cycle, other days keep it', () => {
  const p = removeFromProgram(createProgram(uuTemplate(), NOW), { dayId: 'U1', exerciseId: 'bench' });
  for (const c of [1, 2, 4]) {
    assert.deepEqual(exIds(programDay(p, c, 'U1')), ['row']);
    assert.deepEqual(exIds(programDay(p, c, 'U2')), ['incline', 'bench']);
  }
});

test('removeFromTemplate: off the same day of the template, so future programs lack it', () => {
  const t = removeFromTemplate(uuTemplate(), { dayId: 'U1', exerciseId: 'bench' });
  assert.deepEqual(exIds(t.days[0]), ['row']);
  assert.deepEqual(exIds(t.days[1]), ['incline', 'bench']);
  assert.deepEqual(exIds(createProgram(t, NOW).days[0]), ['row']);
});

test('dayHasExercise: whether that day (as it is this cycle) has it', () => {
  const p = createProgram(uuTemplate(), NOW);
  assert.equal(dayHasExercise(p, 1, 'U1', 'bench'), true);
  assert.equal(dayHasExercise(p, 1, 'U1', 'incline'), false);
  assert.equal(dayHasExercise(p, 1, 'nope', 'bench'), false);
});

test('programDay: per-cycle swaps saved by st-v46 still apply for their cycle', () => {
  const p = { ...createProgram(uuTemplate(), NOW), exerciseSwaps: { 1: { bench: 'db-bench' } } };
  assert.deepEqual(exIds(programDay(p, 1, 'U2')), ['incline', 'db-bench']);
  assert.deepEqual(exIds(programDay(p, 2, 'U2')), ['incline', 'bench']);
  const old = createProgram(uuTemplate(), NOW); delete old.exerciseSwaps;
  assert.deepEqual(exIds(programDay(old, 1, 'U1')), ['bench', 'row']);
});

test('editProgramDays: new exercises from the next workout; the template is untouched', () => {
  const t = makeTemplate();
  const p = advanceN(createProgram(t, NOW), 1); // A done, B next
  const days = p.days.map(d => (d.id === 'B' ? { ...d, exercises: [{ exerciseId: 'squat', defaultSets: 4 }] } : d));
  const q = editProgramDays(p, days, NOW);
  assert.equal(nextUp(q).day.exercises[0].exerciseId, 'squat');
  assert.deepEqual(q.position, { cycle: 1, dayIndex: 1 });
  assert.equal(t.days[1].exercises[0].exerciseId, 'bench-press');
  assert.deepEqual(q.cycleOrderOverrides, {});
});

test('editProgramDays: days already done this cycle keep their places, the rest follow the new order', () => {
  const p = advanceN(createProgram(makeTemplate(6, ['A', 'B', 'C', 'D']), NOW), 2); // A, B done
  const q = editProgramDays(p, ['D', 'A', 'C', 'B'].map(day), NOW);
  assert.deepEqual(cycleOrder(q, 1), ['A', 'B', 'D', 'C']);
  assert.equal(nextUp(q).day.id, 'D');
  assert.deepEqual(cycleOrder(q, 2), ['D', 'A', 'C', 'B']);
});

test('editProgramDays: a removed day that was done stays in this cycle; added days join', () => {
  const p = advanceN(createProgram(makeTemplate(), NOW), 1); // A done
  const q = editProgramDays(p, ['B', 'C', 'E'].map(day), NOW);
  assert.deepEqual(cycleOrder(q, 1), ['A', 'B', 'C', 'E']);
  assert.equal(nextUp(q).day.id, 'B');
  assert.deepEqual(cycleOrder(q, 2), ['B', 'C', 'E']);
});

test('editProgramDays: nothing left this cycle moves on (or finishes on the last cycle)', () => {
  const p = advanceN(createProgram(makeTemplate(2), NOW), 2); // A, B done; C next
  const q = editProgramDays(p, ['A', 'B'].map(day), NOW);
  assert.deepEqual(q.position, { cycle: 2, dayIndex: 0 });
  assert.equal(nextUp(q).day.id, 'A');
  const last = advanceN(createProgram(makeTemplate(2), NOW), 5); // cycle 2, C next
  const done = editProgramDays(last, ['A', 'B'].map(day), NOW);
  assert.equal(done.status, 'finished');
  assert.equal(done.finishedAt, NOW);
});

test('editProgramDays: a cycle-only swap made earlier is kept for the days already done', () => {
  let p = advanceN(createProgram(makeTemplate(), NOW), 0);
  p = swap(p, makeTemplate(), 'C', 'cycle').program; // C, B, A this cycle
  p = advance(p, 'done', NOW); // C done
  const q = editProgramDays(p, ['A', 'B', 'C'].map(day), NOW); // exercises only, no reorder
  assert.deepEqual(cycleOrder(q, 1), ['C', 'B', 'A']);
  assert.equal(nextUp(q).day.id, 'B');
  assert.deepEqual(cycleOrder(q, 2), ['A', 'B', 'C']);
  const r = editProgramDays(p, ['B', 'A', 'C'].map(day), NOW); // reordered: the new order wins
  assert.deepEqual(cycleOrder(r, 1), ['C', 'B', 'A']);
  const r2 = editProgramDays(p, ['C', 'A', 'B'].map(day), NOW);
  assert.deepEqual(cycleOrder(r2, 1), ['C', 'A', 'B']);
});

test('editProgramDays: removed days keep their names for logged workouts; added days go last this cycle', () => {
  const p = advanceN(createProgram(makeTemplate(), NOW), 1);
  const q = editProgramDays(p, ['B', 'C', 'E'].map(day), NOW);
  assert.equal(dayNameOf(q, 'A'), 'Day A');
  assert.equal(dayNameOf(q, 'E'), 'Day E');
  assert.equal(dayNameOf(q, 'Z'), undefined);
  const back = editProgramDays(q, ['A', 'B', 'C', 'E'].map(day), NOW); // A added back: no longer removed
  assert.equal(back.removedDays, undefined);
});

test('totalPositions: each cycle counts its own days', () => {
  const p = advanceN(createProgram(makeTemplate(6), NOW), 1);
  assert.equal(totalPositions(p), 18);
  const q = editProgramDays(p, ['B', 'C'].map(day), NOW); // cycle 1 keeps A: 3 + 5 × 2
  assert.equal(totalPositions(q), 13);
});

test('advance records when each day happened (History shows rest days by it)', () => {
  const p = advance(createProgram(makeTemplate(), NOW), 'rest', NOW);
  assert.equal(p.dayLog[0].at, NOW);
  assert.equal(p.dayLog[0].outcome, 'rest');
});
