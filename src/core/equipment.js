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
// list, or an id map) is given and another exercise shares the name as a different version
// (equipment / attachment), the version is added ("Lateral Raise - Machine" vs "Lateral Raise -
// Dumbbell"; a cable one without an attachment says "Cable"); unique names stay plain. Archived
// exercises count, so old workouts in History stay unambiguous.
export function displayName(ex, all) {
  const { name, version } = nameParts(ex, all);
  return version ? `${name} - ${version}` : name;
}

// The same, in two parts, so screens can show the version quieter than the name:
// { name: 'Lateral Raise', version: 'Machine' } (version null when there is none).
export function nameParts(ex, all) {
  const n = normalizeExercise(ex);
  if (n.attachment && n.attachment !== 'None') return { name: n.name, version: n.attachment };
  if (all && (sharedNames(all).get(key(n.name))?.size ?? 0) > 1) return { name: n.name, version: n.equipment };
  return { name: n.name, version: null };
}

// name key → set of versions ("Machine|", "Cable|Rope"), built once per exercise list / id map.
const sharedCache = new WeakMap();
function sharedNames(all) {
  let m = sharedCache.get(all);
  if (m) return m;
  m = new Map();
  for (const o of Array.isArray(all) ? all : Object.values(all)) {
    const n = normalizeExercise(o);
    const k = key(n.name);
    if (!m.has(k)) m.set(k, new Set());
    m.get(k).add(`${n.equipment}|${n.attachment ?? ''}`);
  }
  sharedCache.set(all, m);
  return m;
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
