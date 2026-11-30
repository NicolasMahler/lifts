import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dragTarget, dragShift, moveItem } from '../src/ui/reorder.js';

const H = 56; // row height

test('small drags keep the row where it is', () => {
  assert.equal(dragTarget({ from: 2, dy: 20, rowHeight: H, count: 5 }), 2);
  assert.equal(dragTarget({ from: 2, dy: -27, rowHeight: H, count: 5 }), 2);
});

test('dragging past half a row moves one slot', () => {
  assert.equal(dragTarget({ from: 2, dy: 30, rowHeight: H, count: 5 }), 3);
  assert.equal(dragTarget({ from: 2, dy: -30, rowHeight: H, count: 5 }), 1);
});

test('target is clamped to the list', () => {
  assert.equal(dragTarget({ from: 1, dy: -500, rowHeight: H, count: 5 }), 0);
  assert.equal(dragTarget({ from: 1, dy: 500, rowHeight: H, count: 5 }), 4);
});

test('rows between from and target slide out of the way', () => {
  // dragging row 1 down to 3: rows 2 and 3 move up one row, others stay
  assert.deepEqual([0, 1, 2, 3, 4].map(i => dragShift(i, 1, 3, H)), [0, 0, -H, -H, 0]);
  // dragging row 3 up to 1: rows 1 and 2 move down
  assert.deepEqual([0, 1, 2, 3, 4].map(i => dragShift(i, 3, 1, H)), [0, H, H, 0, 0]);
});

test('moveItem takes an item out and drops it at the new index', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(moveItem(['a', 'b'], 1, 1), ['a', 'b']);
});
