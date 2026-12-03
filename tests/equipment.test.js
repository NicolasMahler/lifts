import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EQUIPMENT, ATTACHMENTS, normalizeExercise, displayName, nameParts, isDuplicate, copyExercise } from '../src/core/equipment.js';

const rope = {
  id: 'pd-rope', name: 'Triceps Pushdown', primaryMuscle: 'Triceps', secondaryMuscles: [],
  isBodyweight: false, archived: false, equipment: 'Cable', attachment: 'Rope',
};

test('vocabularies match the spec', () => {
  assert.deepEqual(EQUIPMENT, ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Other']);
  assert.deepEqual(ATTACHMENTS, ['Rope', 'Straight bar', 'Curved (EZ) bar', 'V-handle', 'Single handle', 'Lat bar', 'None']);
});

test('display name adds the attachment', () => {
  assert.equal(displayName({ name: 'Triceps Pushdown', equipment: 'Cable', attachment: 'Rope' }), 'Triceps Pushdown - Rope');
});

test('display name leaves out None and missing attachments', () => {
  assert.equal(displayName({ name: 'Triceps Pushdown', equipment: 'Cable', attachment: 'None' }), 'Triceps Pushdown');
  assert.equal(displayName({ name: 'Bench Press', attachment: null }), 'Bench Press');
  assert.equal(displayName({ name: 'Bench Press' }), 'Bench Press');
});

test('old bodyweight exercise is read as Bodyweight equipment', () => {
  const n = normalizeExercise({ id: 'x', name: 'Pull-Up', isBodyweight: true });
  assert.equal(n.equipment, 'Bodyweight');
  assert.equal(n.attachment, null);
  assert.equal(n.isBodyweight, true);
});

test('old non-bodyweight exercise is read as Other', () => {
  assert.equal(normalizeExercise({ id: 'x', name: 'Landmine Press', isBodyweight: false }).equipment, 'Other');
});

test('non-cable equipment drops any attachment', () => {
  assert.equal(normalizeExercise({ id: 'x', name: 'Bench', equipment: 'Barbell', attachment: 'Rope' }).attachment, null);
});

test('cable without an attachment gets None', () => {
  assert.equal(normalizeExercise({ id: 'x', name: 'Crunch', equipment: 'Cable' }).attachment, 'None');
});

test('equipment decides the bodyweight flag', () => {
  assert.equal(normalizeExercise({ id: 'x', name: 'Dip', equipment: 'Bodyweight', isBodyweight: false }).isBodyweight, true);
  assert.equal(normalizeExercise({ id: 'x', name: 'Dip', equipment: 'Machine', isBodyweight: true }).isBodyweight, false);
});

test('normalize does not mutate its input', () => {
  const ex = { id: 'x', name: 'Bench', equipment: 'Barbell', attachment: 'Rope' };
  normalizeExercise(ex);
  assert.equal(ex.attachment, 'Rope');
});

test('an unchanged copy is a duplicate', () => {
  assert.equal(isDuplicate(copyExercise(rope), [rope]), true);
});

test('a copy with a different attachment is not a duplicate', () => {
  assert.equal(isDuplicate({ ...copyExercise(rope), attachment: 'Straight bar' }, [rope]), false);
});

test('duplicate check ignores case and surrounding spaces in the name', () => {
  assert.equal(isDuplicate({ ...copyExercise(rope), name: '  triceps PUSHDOWN ' }, [rope]), true);
});

test('archived exercises do not block a duplicate', () => {
  assert.equal(isDuplicate(copyExercise(rope), [{ ...rope, archived: true }]), false);
});

test('an exercise is not a duplicate of itself', () => {
  assert.equal(isDuplicate(rope, [rope]), false);
});

test('copy has a new id and the same details', () => {
  const c = copyExercise({ ...rope, archived: true });
  assert.notEqual(c.id, rope.id);
  for (const k of ['name', 'primaryMuscle', 'secondaryMuscles', 'equipment', 'attachment', 'isBodyweight']) assert.deepEqual(c[k], rope[k], k);
  assert.equal(c.archived, false);
});

// --- names that are shared by more than one exercise get the equipment ---
const lr = (id, equipment, extra = {}) => ({ id, name: 'Lateral Raise', equipment, ...extra });

test('displayName: two exercises with the same name show their equipment', () => {
  const all = [lr('a', 'Dumbbell'), lr('b', 'Machine'), { id: 'c', name: 'Bench Press', equipment: 'Barbell' }];
  assert.equal(displayName(all[0], all), 'Lateral Raise - Dumbbell');
  assert.equal(displayName(all[1], all), 'Lateral Raise - Machine');
  assert.equal(displayName(all[2], all), 'Bench Press'); // unique name: unchanged
});

test('displayName: works with an id map too, and ignores case and spaces', () => {
  const byId = { a: lr('a', 'Dumbbell'), b: { id: 'b', name: ' lateral raise ', equipment: 'Machine' } };
  assert.equal(displayName(byId.a, byId), 'Lateral Raise - Dumbbell');
});

test('displayName: a cable attachment still wins; a cable without one says Cable', () => {
  const all = [lr('a', 'Dumbbell'), lr('b', 'Cable', { attachment: 'Single handle' }), lr('c', 'Cable', { attachment: 'None' })];
  assert.equal(displayName(all[1], all), 'Lateral Raise - Single handle');
  assert.equal(displayName(all[2], all), 'Lateral Raise - Cable');
});

test('displayName: an archived twin still counts (old workouts in History stay clear)', () => {
  const all = [lr('a', 'Dumbbell', { archived: true }), lr('b', 'Machine')];
  assert.equal(displayName(all[1], all), 'Lateral Raise - Machine');
});

test('displayName: without the list, the plain name (as before)', () => {
  assert.equal(displayName(lr('b', 'Machine')), 'Lateral Raise');
});

test('displayName: two cable versions, one without an attachment, says Cable', () => {
  const all = [{ id: 'a', name: 'Face Pull', equipment: 'Cable', attachment: 'Rope' }, { id: 'b', name: 'Face Pull', equipment: 'Cable', attachment: 'None' }];
  assert.equal(displayName(all[0], all), 'Face Pull - Rope');
  assert.equal(displayName(all[1], all), 'Face Pull - Cable');
});

test('displayName: a leftover attachment on a non-cable record is ignored', () => {
  const all = [{ id: 'a', name: 'Lateral Raise', equipment: 'Dumbbell', attachment: 'Rope' }, lr('b', 'Machine')];
  assert.equal(displayName(all[0], all), 'Lateral Raise - Dumbbell');
  assert.equal(displayName(all[0]), 'Lateral Raise');
});

test('nameParts: the name and its version separately', () => {
  const all = [lr('a', 'Dumbbell'), lr('b', 'Machine')];
  assert.deepEqual(nameParts(all[1], all), { name: 'Lateral Raise', version: 'Machine' });
  assert.deepEqual(nameParts({ name: 'Cable Crunch', equipment: 'Cable', attachment: 'Rope' }), { name: 'Cable Crunch', version: 'Rope' });
  assert.deepEqual(nameParts({ name: 'Bench Press', equipment: 'Barbell' }, all), { name: 'Bench Press', version: null });
});
