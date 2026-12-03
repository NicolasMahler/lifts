// Equipment, attachments, display names, duplicates, copying.
// Spec: docs/superpowers/specs/2026-11-29-equipment-attachments-design.md
import { uid } from './ids.js';

export const EQUIPMENT = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Other'];
export const ATTACHMENTS = ['Rope', 'Straight bar', 'Curved (EZ) bar', 'V-handle', 'Single handle', 'Lat bar', 'None'];

// Fills equipment for old records and keeps attachment / isBodyweight consistent with it.
export function normalizeExercise(ex) {
  const equipment = EQUIPMENT.includes(ex.equipment) ? ex.equipment : (ex.isBodyweight ? 'Bodyweight' : 'Other');
  const attachment = equipment === 'Cable' ? (ATTACHMENTS.includes(ex.attachment) ? ex.attachment : 'None') : null;
  return { ...ex, equipment, attachment, isBodyweight: equipment === 'Bodyweight' };
}

const key = (s) => (s ?? '').trim().toLowerCase();

// The name to show. A cable attachment is added ("Cable Crunch - Rope"). When `all` (the exercise
// list, or an id map) is given and another exercise shares the name with different equipment,
// the equipment is added ("Lateral Raise - Machine" vs "Lateral Raise - Dumbbell"); unique names
// stay plain. Archived exercises count, so old workouts in History stay unambiguous.
export function displayName(ex, all) {
  if (ex.attachment && ex.attachment !== 'None') return `${ex.name} - ${ex.attachment}`;
  if (all) {
    const list = Array.isArray(all) ? all : Object.values(all);
    const equipment = normalizeExercise(ex).equipment;
    const shared = list.some(o => o.id !== ex.id && key(o.name) === key(ex.name) && normalizeExercise(o).equipment !== equipment);
    if (shared) return `${ex.name} - ${equipment}`;
  }
  return ex.name;
}

export function isDuplicate(candidate, exercises) {
  const c = normalizeExercise(candidate);
  return exercises.some(e => {
    if (e.id === c.id || e.archived) return false;
    const n = normalizeExercise(e);
    return key(n.name) === key(c.name) && n.equipment === c.equipment && n.attachment === c.attachment;
  });
}

export const copyExercise = (ex) => ({
  ...normalizeExercise(ex),
  id: uid(),
  secondaryMuscles: [...(ex.secondaryMuscles ?? [])],
  archived: false,
});
