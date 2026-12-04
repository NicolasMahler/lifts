import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savedDayFrom, pasteDay, dayDiffers, addedHere, templatesUsing, linkedSource, copyName } from '../src/core/days.js';

const ex = (exerciseId, defaultSets = 3) => ({ exerciseId, defaultSets });
const pushA = { id: 'sd1', name: 'Push A', exercises: [ex('bench', 4), ex('ohp')] };

test('savedDayFrom: a template day becomes a saved day (its own copy)', () => {
  const day = { id: 'd1', name: 'Push A', isRest: false, exercises: [ex('bench', 4)] };
  const s = savedDayFrom(day, 'sd9');
  assert.deepEqual(s, { id: 'sd9', name: 'Push A', exercises: [ex('bench', 4)] });
  s.exercises[0].defaultSets = 9;
  assert.equal(day.exercises[0].defaultSets, 4);
});

test('pasteDay: an empty day takes the saved day\'s name and exercises, remembering the source', () => {
  const day = { id: 'd3', name: 'Day 3', isRest: false, exercises: [] };
  const p = pasteDay(day, pushA);
  assert.equal(p.id, 'd3');
  assert.equal(p.name, 'Push A');
  assert.equal(p.sourceDayId, 'sd1');
  assert.deepEqual(p.exercises, pushA.exercises);
  p.exercises[0].defaultSets = 9;
  assert.equal(pushA.exercises[0].defaultSets, 4); // a copy, not shared
});

test('dayDiffers: exercises, their order or their sets', () => {
  const same = { exercises: [ex('bench', 4), ex('ohp')] };
  assert.equal(dayDiffers(same, pushA), false);
  assert.equal(dayDiffers({ exercises: [ex('ohp'), ex('bench', 4)] }, pushA), true);
  assert.equal(dayDiffers({ exercises: [ex('bench', 5), ex('ohp')] }, pushA), true);
  assert.equal(dayDiffers({ exercises: [ex('bench', 4)] }, pushA), true);
  assert.equal(dayDiffers({ name: 'Push A heavy', exercises: [ex('bench', 4), ex('ohp')] }, pushA), false); // a rename alone isn't a change
});

test('addedHere: exercises in the day that the saved day does not have', () => {
  assert.deepEqual([...addedHere({ exercises: [ex('bench', 4), ex('lat-raise')] }, pushA)], ['lat-raise']);
});

test('linkedSource: the saved day a template day came from, if it still exists', () => {
  assert.equal(linkedSource({ sourceDayId: 'sd1' }, [pushA]), pushA);
  assert.equal(linkedSource({ sourceDayId: 'gone' }, [pushA]), null);
  assert.equal(linkedSource({}, [pushA]), null);
});

test('templatesUsing: how many templates have a day from it', () => {
  const ts = [{ days: [{ sourceDayId: 'sd1' }, { sourceDayId: 'sd1' }] }, { days: [{}] }, { days: [{ sourceDayId: 'sd1' }] }];
  assert.equal(templatesUsing(ts, 'sd1'), 2);
  assert.equal(templatesUsing(ts, 'sd2'), 0);
});

test('copyName: a free name for "Save as new day"', () => {
  assert.equal(copyName('Push A', [pushA]), 'Push A 2');
  assert.equal(copyName('Push A', [pushA, { name: 'Push A 2' }]), 'Push A 3');
  assert.equal(copyName('Pull', [pushA]), 'Pull');
});
