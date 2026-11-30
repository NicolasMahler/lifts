import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dragTarget, dragShift, dropOffset, moveItem } from '../src/ui/reorder.js';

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

test('a dropped row starts where the finger let go, relative to its new slot', () => {
  // dragged up 170px from slot 3 to slot 0: new slot is 168px up, so it starts 2px above it
  assert.equal(dropOffset({ from: 3, to: 0, dy: -170, rowHeight: H }), -2);
  // dragged down 40px, landing one slot lower: starts 16px above the new slot
  assert.equal(dropOffset({ from: 1, to: 2, dy: 40, rowHeight: H }), -16);
  // let go without moving a slot: glides back from where it was
  assert.equal(dropOffset({ from: 2, to: 2, dy: 20, rowHeight: H }), 20);
});
