import { test } from 'node:test';
import assert from 'node:assert/strict';
import { warmupAllowed } from '../src/core/warmup.js';

const byId = {
  bench: { id: 'bench', primaryMuscle: 'Chest' },
  incline: { id: 'incline', primaryMuscle: 'Chest' },
  row: { id: 'row', primaryMuscle: 'Lats/Upper Back' },
};
const entries = (...ids) => ids.map(exerciseId => ({ exerciseId, sets: [] }));
const allowed = (es) => es.map((_, i) => warmupAllowed(es, i, byId));

test('second exercise for the same primary muscle gets no warm-up', () => {
  assert.deepEqual(allowed(entries('bench', 'incline')), [true, false]);
});

test('a different muscle in between does not reset the rule', () => {
  assert.deepEqual(allowed(entries('bench', 'row', 'incline')), [true, true, false]);
});

test('a single exercise can warm up', () => {
  assert.deepEqual(allowed(entries('row')), [true]);
});
