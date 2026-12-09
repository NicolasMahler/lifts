import { test } from 'node:test';
import assert from 'node:assert/strict';
import { platesFor } from '../src/core/plates.js';

test('plates for each side, heaviest first', () => {
  assert.deepEqual(platesFor(235), { perSide: [45, 45, 5], short: 0, belowBar: false });
  assert.deepEqual(platesFor(135), { perSide: [45], short: 0, belowBar: false });
  assert.deepEqual(platesFor(100), { perSide: [25, 2.5], short: 0, belowBar: false });
  assert.deepEqual(platesFor(405), { perSide: [45, 45, 45, 45], short: 0, belowBar: false });
  assert.deepEqual(platesFor(185), { perSide: [45, 25], short: 0, belowBar: false });
  assert.deepEqual(platesFor(165), { perSide: [45, 10, 5], short: 0, belowBar: false });
});

test('just the bar, below the bar, and weights plates cannot make', () => {
  assert.deepEqual(platesFor(45), { perSide: [], short: 0, belowBar: false });
  assert.deepEqual(platesFor(40), { perSide: [], short: 0, belowBar: true });
  assert.deepEqual(platesFor(232), { perSide: [45, 45, 2.5], short: 2, belowBar: false }); // 230 loaded
  assert.deepEqual(platesFor(47.5), { perSide: [], short: 2.5, belowBar: false });
});

test('a different bar weight', () => {
  assert.deepEqual(platesFor(135, 35), { perSide: [45, 5], short: 0, belowBar: false });
  assert.deepEqual(platesFor(20, 20), { perSide: [], short: 0, belowBar: false });
});

test('no weight, nothing to show', () => {
  assert.equal(platesFor(null), null);
  assert.equal(platesFor(undefined), null);
  assert.equal(platesFor(''), null);
  assert.equal(platesFor(Number.NaN), null);
  assert.equal(platesFor(0), null);
});

test('loading by hand: pairs stay as loaded, heaviest inside', async () => {
  const { addPair, removePair, loadedTotal } = await import('../src/core/plates.js');
  let s = addPair([], 25);
  s = addPair(s, 45);
  assert.deepEqual(s, [45, 25]);
  assert.equal(loadedTotal(s, 45), 185);
  s = addPair(s, 25);
  assert.deepEqual(s, [45, 25, 25]); // not 45 + 45 + 5
  assert.equal(loadedTotal(s, 45), 235);
  assert.deepEqual(removePair(s, 25), [45, 25]);
  assert.deepEqual(removePair(s, 10), s);
  assert.equal(loadedTotal(addPair([], 2.5), 45), 50);
});
