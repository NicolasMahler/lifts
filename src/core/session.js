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
