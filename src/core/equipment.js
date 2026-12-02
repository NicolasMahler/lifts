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

export const displayName = (ex) =>
  (ex.attachment && ex.attachment !== 'None' ? `${ex.name} - ${ex.attachment}` : ex.name);

const key = (s) => (s ?? '').trim().toLowerCase();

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
