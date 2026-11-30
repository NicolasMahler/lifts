import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropdownPlacement } from '../src/ui/placement.js';

// Field 44px tall; viewport 812px tall with a 70px tab bar at the bottom.
const opts = { gap: 6, margin: 12, bottomInset: 70, viewportHeight: 812, maxFraction: 0.5 };

test('opens below the field when there is room', () => {
  const p = dropdownPlacement({ top: 150, bottom: 194 }, 300, opts);
  assert.deepEqual(p, { side: 'below', top: 200, maxHeight: 300 });
});

test('caps the card at half the screen and lets it scroll', () => {
  const p = dropdownPlacement({ top: 150, bottom: 194 }, 1200, opts);
  assert.equal(p.side, 'below');
  assert.equal(p.maxHeight, 406);
});

test('opens above the field near the bottom of the screen', () => {
  const p = dropdownPlacement({ top: 600, bottom: 644 }, 300, opts);
  assert.equal(p.side, 'above');
  assert.equal(p.maxHeight, 300);
  assert.equal(p.top, 600 - 6 - 300);
});

test('picks the roomier side when neither fits, and shrinks to fit', () => {
  const p = dropdownPlacement({ top: 380, bottom: 424 }, 1200, { ...opts, maxFraction: 1 });
  assert.equal(p.side, 'above');
  assert.equal(p.maxHeight, 380 - 6 - 12);
  assert.equal(p.top, 12);
});
