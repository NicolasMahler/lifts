import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swipeStep, swipeAxis } from '../src/ui/swipe.js';

const W = 375; // phone width

test('a short drag springs back', () => {
  assert.equal(swipeStep({ dx: -40, dt: 400, width: W }), 0);
});

test('a long drag moves one day; left = next, right = previous', () => {
  assert.equal(swipeStep({ dx: -120, dt: 600, width: W }), 1);
  assert.equal(swipeStep({ dx: 120, dt: 600, width: W }), -1);
});

test('a drag across the whole screen still moves only one day', () => {
  assert.equal(swipeStep({ dx: -900, dt: 300, width: W }), 1);
});

test('a quick flick moves one day even if short', () => {
  assert.equal(swipeStep({ dx: -45, dt: 80, width: W }), 1);
});

test('a tiny fast twitch does not count as a flick', () => {
  assert.equal(swipeStep({ dx: -15, dt: 20, width: W }), 0);
});

test('axis waits for real movement, then locks to the stronger direction', () => {
  assert.equal(swipeAxis(4, 3), null);
  assert.equal(swipeAxis(14, 4), 'x');
  assert.equal(swipeAxis(8, 12), 'y');
  // diagonal-ish movement goes to the page scroll, not the carousel
  assert.equal(swipeAxis(12, 10), 'y');
});
