// "Last time" and PR detection. Spec §9, §12.
import { isWorking, effectiveWeight, e1rm, sessionVolume } from './calc.js';

const counts = (s) => !s.isDeload && !s.inProgress;

const workingSetsOf = (session, exerciseId) =>
  session.entries.filter(e => e.exerciseId === exerciseId).flatMap(e => e.sets.filter(isWorking));

// The working sets from the last time the exercise was done. With dayId, the last time it was
// done on that day comes first (heavy bench on Day 1 and light bench on Day 3 each follow their
// own), then the last time anywhere. Program days share their ids with the template's days, so
// a new run of the same template still finds them.
export function lastTime(sessions, exerciseId, { excludeSessionId, dayId } = {}) {
  const latest = (sameDay) => {
    let best = null;
    for (const s of sessions) {
      if (!counts(s) || s.id === excludeSessionId || (sameDay && s.dayId !== dayId)) continue;
      const sets = workingSetsOf(s, exerciseId);
      if (sets.length && (!best || s.date > best.date)) best = { date: s.date, sets };
    }
    return best ? best.sets : [];
  };
  const onDay = dayId ? latest(true) : [];
  return onDay.length ? onDay : latest(false);
}

// earlierSets: working sets logged earlier in the current workout, so a repeat of the
// same weight isn't badged twice. With no earlier *sessions* there is never a PR.
// Three kinds: heaviest weight, best estimated 1RM (1-12 reps), and reps — more reps than ever
// at this weight or heavier. A set some earlier set matched or beat on both weight and reps is
// never a PR (an e1rm alone can't say so: sets past 12 reps have none).
export const isPr = (f) => f.e1rm || f.weight || f.reps;

export function prFlags(set, exercise, priorSessions, { earlierSets = [] } = {}) {
  const none = { e1rm: false, weight: false, reps: false };
  if (!isWorking(set)) return none;
  const fromSessions = priorSessions.filter(counts).flatMap(s => workingSetsOf(s, exercise.id));
  if (!fromSessions.length) return none;
  const prior = [...fromSessions, ...earlierSets.filter(isWorking)];

  const weight = effectiveWeight(set, exercise);
  const reps = set.reps ?? 0;
  if (reps < 1) return none;
  const matched = prior.some(p => effectiveWeight(p, exercise) >= weight && (p.reps ?? 0) >= reps);
  if (matched) return none;
  const bestWeight = Math.max(...prior.map(p => effectiveWeight(p, exercise)));
  const bestE1rm = Math.max(...prior.map(p => e1rm(p, exercise) ?? -Infinity));
  const mine = e1rm(set, exercise);
  return { e1rm: mine !== null && mine > bestE1rm, weight: weight > bestWeight, reps: true };
}

// The note shown in grey on an exercise: the most recent note left on it in a finished workout,
// so a setting like "seat at 4" carries on until it's replaced. A note removed with × is saved as
// '' and stops older notes carrying on; workouts with no note (or only spaces) are skipped.
// Null when there is none.
export function lastNote(sessions, exerciseId, { excludeSessionId } = {}) {
  let best = null;
  for (const s of sessions) {
    if (s.inProgress || s.id === excludeSessionId) continue;
    const note = s.entries.find(e => e.exerciseId === exerciseId)?.note;
    if (typeof note !== 'string' || (note !== '' && !note.trim())) continue;
    if (!best || s.date > best.date) best = { date: s.date, note: note.trim() };
  }
  return best?.note || null;
}

// Volume (lb) of the last finished workout of a day, or null if it hasn't been done. Any program
// counts (a new run of the same template shares its day ids), and so does a deload: it was the last time.
export function lastDayVolume(sessions, dayId, exercisesById) {
  let last = null;
  for (const s of sessions) if (s.dayId === dayId && !s.inProgress && (!last || s.date > last.date)) last = s;
  return last ? sessionVolume(last, exercisesById) : null;
}
