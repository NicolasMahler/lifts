// Builds a new in-progress session for the next-up day. Plan Task 10 row-count rule.
import { uid } from './ids.js';
import { lastTime } from './history.js';
import { deloadTargets } from './deload.js';

export const blankSet = () => ({ reps: null, weight: null, isWarmup: false, done: false });

const filled = (v) => v !== null && v !== undefined && v !== '';
// On Finish/End: drop rows that are unticked and empty, then exercises left with no rows.
export const cleanEntries = (entries) => entries
  .map(e => ({ ...e, sets: e.sets.filter(s => s.done || filled(s.reps) || filled(s.weight)) }))
  .filter(e => e.sets.length);

// Grey weight for working set i when last time gives it none: the weight of the nearest earlier
// working set of the same exercise — typed, or else the grey weight it shows (shown[k]), so a set
// added beyond last time's count follows the one above it. Warm-ups neither pass on nor receive one.
export function carriedWeight(sets, i, shown = []) {
  if (!sets[i] || sets[i].isWarmup) return null;
  for (let k = i - 1; k >= 0; k--) {
    if (!sets[k] || sets[k].isWarmup) continue;
    if (filled(sets[k].weight)) return sets[k].weight;
    if (shown[k] != null) return shown[k];
  }
  return null;
}

export function buildSession({ program, next, sessions, settings, now }) {
  const targets = next.isDeload ? deloadTargets(program, sessions, next.day.id, settings) : {};
  return {
    id: uid(),
    programId: program.id,
    cycle: next.cycle,
    dayId: next.day.id,
    date: now,
    isDeload: next.isDeload,
    inProgress: true,
    entries: next.day.exercises.map(({ exerciseId, defaultSets }) => {
      const rows = next.isDeload
        ? (targets[exerciseId]?.length ?? defaultSets)
        : Math.max(defaultSets, lastTime(sessions, exerciseId).length);
      return { exerciseId, sets: Array.from({ length: rows }, blankSet) };
    }),
  };
}
