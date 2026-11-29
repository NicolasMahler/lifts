import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgram, cycleOrder, nextUp, advance, skip, swap } from '../src/core/program.js';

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
