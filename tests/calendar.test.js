import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, dayKey, addMonths } from '../src/core/calendar.js';

test('a month grid starts on Monday and fills whole weeks', () => {
  const g = monthGrid(2026, 10); // November 2026: the 1st is a Sunday
  assert.equal(g.length, 42);
  assert.deepEqual(g.slice(0, 7), [null, null, null, null, null, null, 1]);
  assert.equal(g[35], 30);
  assert.deepEqual(g.slice(36), [null, null, null, null, null, null]);
  const feb = monthGrid(2027, 1); // February 2027: the 1st is a Monday, 28 days
  assert.equal(feb.length, 28);
  assert.equal(feb[0], 1);
  assert.equal(feb[27], 28);
});

test('day keys are local calendar days', () => {
  assert.equal(dayKey(new Date(2026, 10, 3, 23, 59)), '2026-11-03');
  assert.equal(dayKey(new Date(2026, 0, 1, 0, 0)), '2026-01-01');
  assert.equal(dayKey(new Date(2026, 10, 3).toISOString()), '2026-11-03'); // accepts ISO strings
});

test('months step across year ends', () => {
  assert.deepEqual(addMonths({ year: 2026, month: 11 }, 1), { year: 2027, month: 0 });
  assert.deepEqual(addMonths({ year: 2026, month: 0 }, -1), { year: 2025, month: 11 });
  assert.deepEqual(addMonths({ year: 2026, month: 5 }, -1), { year: 2026, month: 4 });
});
