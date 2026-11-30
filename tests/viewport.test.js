import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchGap } from '../src/ui/viewport.js';

// iPhone 13-ish: screen 390×844 CSS px, status bar ~47px.
const phone = { standalone: true, screenWidth: 390, screenHeight: 844, innerWidth: 390 };

test('home-screen app launched short by the status bar: gap is that amount', () => {
  assert.equal(launchGap({ ...phone, innerHeight: 797 }), 47);
});

test('no gap once iOS reports the full screen', () => {
  assert.equal(launchGap({ ...phone, innerHeight: 844 }), 0);
});

test('never applies in Safari (not standalone)', () => {
  assert.equal(launchGap({ ...phone, standalone: false, innerHeight: 700 }), 0);
});

test('ignores big differences (e.g. keyboard), which are not this bug', () => {
  assert.equal(launchGap({ ...phone, innerHeight: 500 }), 0);
});

test('landscape compares against the short side of the screen', () => {
  // iOS keeps screen.width/height in portrait terms
  assert.equal(launchGap({ ...phone, innerWidth: 844, innerHeight: 390 }), 0);
  assert.equal(launchGap({ ...phone, innerWidth: 844, innerHeight: 370 }), 20);
});
