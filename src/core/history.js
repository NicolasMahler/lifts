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

// earlierSets: working sets logged earlier in the current workout, so a repeat of the
// same weight isn't badged twice. With no earlier *sessions* there is never a PR.
export function prFlags(set, exercise, priorSessions, { earlierSets = [] } = {}) {
  const none = { e1rm: false, weight: false };
  if (!isWorking(set)) return none;
  const fromSessions = priorSessions.filter(counts).flatMap(s => workingSetsOf(s, exercise.id));
  if (!fromSessions.length) return none;
  const prior = [...fromSessions, ...earlierSets.filter(isWorking)];

  const bestWeight = Math.max(...prior.map(p => effectiveWeight(p, exercise)));
  const bestE1rm = Math.max(...prior.map(p => e1rm(p, exercise) ?? -Infinity));
  const mine = e1rm(set, exercise);
  return {
    e1rm: mine !== null && mine > bestE1rm,
    weight: effectiveWeight(set, exercise) > bestWeight,
  };
}
