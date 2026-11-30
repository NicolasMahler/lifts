import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swipeStep, swipeAxis, holdPage, rowOffset, rowSettle } from '../src/ui/swipe.js';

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

test('the page is held still from the first sideways movement, before the swipe is decided', () => {
  assert.equal(holdPage(5, 1, null), true);    // early, clearly sideways: no page nudge
  assert.equal(holdPage(-6, 2, null), true);
  assert.equal(holdPage(2, 1, null), false);   // first-move jitter: too small to judge, so a
  assert.equal(holdPage(3, 0, null), false);   // vertical scroll that starts with it still works
  assert.equal(holdPage(1, 3, null), false);   // early, mostly up/down: let the page scroll
  assert.equal(holdPage(3, 3, null), false);   // diagonal: let the page scroll
  assert.equal(holdPage(0, 0, null), false);
  assert.equal(holdPage(5, 40, 'x'), true);    // once swiping, any drift stays on the carousel
  assert.equal(holdPage(40, 5, 'y'), false);   // once scrolling, the page moves freely
});

// Swipe a set row left to reveal its Delete button (REVEAL px wide).
const REVEAL = 88;

test('a set row follows the finger left, stops at its resting point when swiped right, and resists past Delete', () => {
  assert.equal(rowOffset(-40, false, REVEAL), -40);
  assert.equal(rowOffset(30, false, REVEAL), 0);          // closed row can't go right
  assert.equal(rowOffset(-118, false, REVEAL), -98);      // 30px past the button moves only 10
  assert.equal(rowOffset(40, true, REVEAL), -48);         // open row follows back to the right
  assert.equal(rowOffset(200, true, REVEAL), 0);
  assert.equal(rowOffset(0, true, REVEAL), -REVEAL);
});

test('a set row stays open past half the button or after a left flick, and closes otherwise', () => {
  assert.equal(rowSettle({ dx: -50, dt: 400, open: false, reveal: REVEAL }), true);
  assert.equal(rowSettle({ dx: -40, dt: 400, open: false, reveal: REVEAL }), false);
  assert.equal(rowSettle({ dx: -35, dt: 50, open: false, reveal: REVEAL }), true);   // quick flick left
  assert.equal(rowSettle({ dx: 35, dt: 50, open: true, reveal: REVEAL }), false);    // quick flick right
  assert.equal(rowSettle({ dx: 30, dt: 400, open: true, reveal: REVEAL }), true);    // small drag back: stays open
  assert.equal(rowSettle({ dx: 50, dt: 400, open: true, reveal: REVEAL }), false);
});
