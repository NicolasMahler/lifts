import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swipeStep, swipeAxis, holdPage, rowOffset, rowRelease, rowArmed, edgeStart, edgeBackRelease } from '../src/ui/swipe.js';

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

// Swipe a set row left: it rests open REVEAL px left (Delete button plus a gap), and a full
// swipe past FULL_SWIPE of its width deletes it.
const REVEAL = 100, ROW_W = 335;

test('a set row follows the finger left up to its full width, never right of closed', () => {
  assert.equal(rowOffset(-40, false, REVEAL, ROW_W), -40);
  assert.equal(rowOffset(30, false, REVEAL, ROW_W), 0);
  assert.equal(rowOffset(-250, false, REVEAL, ROW_W), -250);     // no resistance: a full swipe can travel
  assert.equal(rowOffset(-500, false, REVEAL, ROW_W), -ROW_W);
  assert.equal(rowOffset(40, true, REVEAL, ROW_W), -60);
  assert.equal(rowOffset(200, true, REVEAL, ROW_W), 0);
  assert.equal(rowOffset(-150, true, REVEAL, ROW_W), -ROW_W + 85);
});

test('on release a set row deletes past 60% of its width, else opens or closes', () => {
  const rel = (dx, dt, open) => rowRelease({ dx, dt, open, reveal: REVEAL, width: ROW_W });
  assert.equal(rel(-210, 400, false), 'delete');             // 210 > 201
  assert.equal(rel(-190, 400, false), 'open');
  assert.equal(rel(-110, 400, true), 'delete');              // already open: 100 + 110
  assert.equal(rel(-60, 400, false), 'open');                // past half the button
  assert.equal(rel(-40, 400, false), 'closed');
  assert.equal(rel(-35, 50, false), 'open');                 // quick flick left opens, never deletes
  assert.equal(rel(35, 50, true), 'closed');                 // quick flick right
  assert.equal(rel(30, 400, true), 'open');                  // small drag back stays open
  assert.equal(rel(60, 400, true), 'closed');
  assert.equal(rowArmed(-202, ROW_W), true);
  assert.equal(rowArmed(-200, ROW_W), false);
});

// --- swipe from the left edge to go back ---

test('edgeStart: only touches that begin at the very left edge', () => {
  assert.equal(edgeStart(8), true);
  assert.equal(edgeStart(24), true);
  assert.equal(edgeStart(40), false);
});

test('edgeBackRelease: far enough → back; short → spring back', () => {
  assert.equal(edgeBackRelease({ dx: 150, dt: 500, width: 390 }), true);   // past a third
  assert.equal(edgeBackRelease({ dx: 100, dt: 500, width: 390 }), false);  // slow and short
});

test('edgeBackRelease: a quick flick right goes back', () => {
  assert.equal(edgeBackRelease({ dx: 60, dt: 80, width: 390 }), true);
  assert.equal(edgeBackRelease({ dx: 20, dt: 20, width: 390 }), false);    // tiny twitch
});

test('edgeBackRelease: dragging left never goes back', () => {
  assert.equal(edgeBackRelease({ dx: -200, dt: 100, width: 390 }), false);
});
