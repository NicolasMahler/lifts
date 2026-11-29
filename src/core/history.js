// "Last time" and PR detection. Spec §9, §12.
import { isWorking, effectiveWeight, e1rm } from './calc.js';

const counts = (s) => !s.isDeload && !s.inProgress;

const workingSetsOf = (session, exerciseId) =>
  session.entries.filter(e => e.exerciseId === exerciseId).flatMap(e => e.sets.filter(isWorking));

export function lastTime(sessions, exerciseId, { excludeSessionId } = {}) {
  let best = null;
  for (const s of sessions) {
    if (!counts(s) || s.id === excludeSessionId) continue;
    const sets = workingSetsOf(s, exerciseId);
    if (sets.length && (!best || s.date > best.date)) best = { date: s.date, sets };
  }
  return best ? best.sets : [];
}

export function prFlags(set, exercise, priorSessions) {
  const none = { e1rm: false, weight: false };
  if (!isWorking(set)) return none;
  const prior = priorSessions.filter(counts).flatMap(s => workingSetsOf(s, exercise.id));
  if (!prior.length) return none;

  const bestWeight = Math.max(...prior.map(p => effectiveWeight(p, exercise)));
  const bestE1rm = Math.max(...prior.map(p => e1rm(p, exercise) ?? -Infinity));
  const mine = e1rm(set, exercise);
  return {
    e1rm: mine !== null && mine > bestE1rm,
    weight: effectiveWeight(set, exercise) > bestWeight,
  };
}
