import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenHeight } from '../src/ui/viewport.js';

// iPhone with Dynamic Island: screen 393×852 CSS px, status bar ~59px.
const phone = { standalone: true, screenWidth: 393, screenHeight: 852, innerWidth: 393 };

test('launched short by the status bar: page should be the full screen height', () => {
  assert.equal(screenHeight({ ...phone, innerHeight: 793 }), 852);
});

test('already full height: same value, so nothing changes', () => {
  assert.equal(screenHeight({ ...phone, innerHeight: 852 }), 852);
});

test('never applies in Safari (not standalone)', () => {
  assert.equal(screenHeight({ ...phone, standalone: false, innerHeight: 700 }), 0);
});

test('ignores big differences (e.g. keyboard), which are not this bug', () => {
  assert.equal(screenHeight({ ...phone, innerHeight: 500 }), 0);
});

test('landscape uses the short side of the screen', () => {
  assert.equal(screenHeight({ ...phone, innerWidth: 852, innerHeight: 393 }), 393);
  assert.equal(screenHeight({ ...phone, innerWidth: 852, innerHeight: 373 }), 393);
});
