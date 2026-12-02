import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumberText } from '../src/ui/numtext.js';

test('whole and decimal numbers', () => {
  assert.equal(parseNumberText('185'), 185);
  assert.equal(parseNumberText('187.5'), 187.5);
  assert.equal(parseNumberText(' 95 '), 95);
});

test('half-typed decimals are kept as their number so far', () => {
  assert.equal(parseNumberText('185.'), 185);
  assert.equal(parseNumberText('.5'), 0.5);
});

test('a comma works as the decimal point (some iPhone regions)', () => {
  assert.equal(parseNumberText('187,5'), 187.5);
  assert.equal(parseNumberText('185,'), 185);
});

test('empty or just a point means no value yet', () => {
  assert.equal(parseNumberText(''), null);
  assert.equal(parseNumberText('.'), null);
  assert.equal(parseNumberText(','), null);
});

test('anything else is rejected', () => {
  assert.ok(Number.isNaN(parseNumberText('1.2.3')));
  assert.ok(Number.isNaN(parseNumberText('12a')));
  assert.ok(Number.isNaN(parseNumberText('-5')));
});
