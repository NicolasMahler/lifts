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

// Reps at a new weight from a set done before, by the Epley estimate (the one PRs use): same
// estimated max, rounded down. Only for 1–12 reps (the estimate's range) and loaded weights, and
// never more than MAX_REP_SHIFT away — on a big jump on a light lift the formula overshoots.
const MAX_REP_SHIFT = 3;
export function repsAt(from, weight) {
  const { reps, weight: w } = from;
  if (reps == null || reps < 1 || reps > 12 || !(w > 0) || !(weight > 0) || weight === w) return reps;
  const est = w * (1 + reps / 30);
  const r = Math.floor(30 * (est / weight - 1) + 1e-9);
  return Math.max(1, reps - MAX_REP_SHIFT, Math.min(reps + MAX_REP_SHIFT, r));
}

// Grey numbers that follow a weight you change. base[i] is row i's grey from last time ({ reps,
// weight }, null for warm-ups or rows past last time's count). When a working set's typed weight
// differs from its grey one, that set's grey reps follow the new weight, and later working sets
// with no typed weight shift by the same amount (a ramp keeps its shape), their reps following too.
// The nearest earlier typed set decides; warm-ups neither pass on nor receive. adjustReps: false
// keeps reps as they were (bodyweight lifts, where the typed number is only the added weight).
export function followGhosts(sets, base, { adjustReps = true } = {}) {
  let delta = 0;
  return sets.map((s, i) => {
    const g = base[i];
    if (s.isWarmup || !g || g.weight == null) return g;
    if (filled(s.weight)) delta = s.weight - g.weight;
    if (!delta) return g;
    const weight = Math.max(0, g.weight + delta);
    return { ...g, weight, reps: adjustReps ? repsAt(g, weight) : g.reps };
  });
}

// The set to spotlight in a live workout: the first unticked set after the last ticked one (across
// exercises, in order), so it follows where you're logging — a skipped set or a warm-up added above
// logged sets doesn't pull it back. When nothing after is left, the earliest unticked set gets it.
// Returns { entry, set } indexes, or null when everything is ticked.
export function spotlight(entries) {
  let lastE = -1, lastS = -1;
  entries.forEach((e, ei) => e.sets.forEach((x, si) => { if (x.done) { lastE = ei; lastS = si; } }));
  const firstUnticked = (fromE, fromS) => {
    for (let ei = fromE; ei < entries.length; ei++) {
      const sets = entries[ei].sets;
      for (let si = ei === fromE ? fromS : 0; si < sets.length; si++) if (!sets[si].done) return { entry: ei, set: si };
    }
    return null;
  };
  return (lastE >= 0 && firstUnticked(lastE, lastS + 1)) || firstUnticked(0, 0);
}

// Replace an exercise mid-workout: the new one takes its place with as many empty working sets
// as the old one had (at least one). Logged sets, warm-ups and the note belonged to the old one.
export function replaceEntry(entry, exerciseId) {
  const n = Math.max(1, entry.sets.filter(s => !s.isWarmup).length);
  return { exerciseId, sets: Array.from({ length: n }, blankSet) };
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
        : Math.max(defaultSets, lastTime(sessions, exerciseId, { dayId: next.day.id }).length);
      return { exerciseId, sets: Array.from({ length: rows }, blankSet) };
    }),
  };
}

// Undo for a deleted set: the set back at its old index (or at the end, if the list has got
// shorter since). Null when its exercise is no longer in the workout.
export function restoreSet(entries, { exerciseId, index, set }) {
  const entry = entries.find(e => e.exerciseId === exerciseId);
  if (!entry) return null;
  const at = Math.min(index, entry.sets.length);
  return entries.map(e => (e === entry ? { ...e, sets: [...e.sets.slice(0, at), set, ...e.sets.slice(at)] } : e));
}

// Workout length in whole minutes: first tick to last tick (sets stamp doneAt when ticked in a
// live workout), leaving out any gap of more than BREAK_MIN between ticks, so a workout left and
// resumed later counts only the time spent training. Null with fewer than two stamped ticks,
// e.g. workouts logged before stamps existed.
const BREAK_MIN = 30;
export function workoutLength(session) {
  const times = session.entries.flatMap(e => e.sets)
    .filter(s => s.done && s.doneAt).map(s => Date.parse(s.doneAt)).filter(t => !Number.isNaN(t))
    .sort((a, b) => a - b);
  if (times.length < 2) return null;
  let ms = 0;
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1];
    if (gap <= BREAK_MIN * 60000) ms += gap;
  }
  return Math.round(ms / 60000);
}

export const fmtLength = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`);
