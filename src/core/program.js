// Program flow: cycles, positions, skip, swap. Spec §7, §11.
// All functions are pure: they return new objects and never mutate inputs.
import { uid } from './ids.js';
import { cleanEntries } from './session.js';
import { programDay } from './programDay.js';

export function createProgram(template, now) {
  return {
    id: uid(),
    templateId: template.id,
    name: template.name,
    cycleCount: template.cycleCount,
    deload: template.deload !== false,
    days: structuredClone(template.days),
    status: 'active',
    startedAt: now,
    finishedAt: null,
    position: { cycle: 1, dayIndex: 0 },
    cycleOrderOverrides: {},
    dayLog: [],
  };
}

// The last cycle is a lighter deload unless the template turned it off.
// Templates and programs saved before the option existed have no field: they keep the deload.
export const isDeloadCycle = (program, cycle) => program.deload !== false && cycle === program.cycleCount;

export { programDay, dayHasExercise, replaceInProgram, replaceInTemplate } from './programDay.js';

export function cycleOrder(program, cycle) {
  return program.cycleOrderOverrides[cycle] ?? program.days.map(d => d.id);
}

export function nextUp(program) {
  if (program.status === 'finished') return null;
  const { cycle, dayIndex } = program.position;
  const dayId = cycleOrder(program, cycle)[dayIndex];
  return { cycle, dayIndex, day: programDay(program, cycle, dayId), isDeload: isDeloadCycle(program, cycle) };
}

export function advance(program, outcome, now, sessionId) {
  if (program.status === 'finished') return program;
  const { cycle, dayIndex } = program.position;
  const order = cycleOrder(program, cycle);
  const entry = { cycle, dayIndex, dayId: order[dayIndex], outcome };
  if (sessionId !== undefined) entry.sessionId = sessionId;

  const next = { ...program, dayLog: [...program.dayLog, entry] };
  if (dayIndex + 1 < order.length) {
    next.position = { cycle, dayIndex: dayIndex + 1 };
  } else if (cycle < program.cycleCount) {
    next.position = { cycle: cycle + 1, dayIndex: 0 };
  } else {
    next.status = 'finished';
    next.finishedAt = now;
  }
  return next;
}

export const skip = (program, now) => advance(program, 'skipped', now);

// Advance only if this session is for the position that is actually next up.
export function completeSession(program, session, now) {
  const next = nextUp(program);
  if (!next || next.cycle !== session.cycle || next.day?.id !== session.dayId) return program;
  return advance(program, 'done', now, session.id);
}

// Ending early: a workout in progress with ticked sets is finished and logged; an empty one is dropped.
export function endProgram(program, inProgressSession, now) {
  let p = program;
  let keepSession = null;
  let dropSessionId = null;
  if (inProgressSession) {
    const hasTicked = inProgressSession.entries.some(e => e.sets.some(s => s.done));
    if (hasTicked) {
      keepSession = { ...inProgressSession, entries: cleanEntries(inProgressSession.entries), inProgress: false, date: now };
      p = completeSession(p, keepSession, now);
    } else {
      dropSessionId = inProgressSession.id;
    }
  }
  return { program: { ...p, status: 'finished', finishedAt: p.finishedAt ?? now }, keepSession, dropSessionId };
}

const swapIds = (ids, a, b) => ids.map(id => (id === a ? b : id === b ? a : id));

export function swap(program, template, targetDayId, scope) {
  const { cycle, dayIndex } = program.position;
  const order = cycleOrder(program, cycle);
  const targetIndex = order.indexOf(targetDayId);
  if (program.status === 'finished' || targetIndex <= dayIndex) {
    throw new Error('Can only swap with a later day this cycle');
  }
  const currentId = order[dayIndex];

  if (scope === 'cycle') {
    return {
      program: { ...program, cycleOrderOverrides: { ...program.cycleOrderOverrides, [cycle]: swapIds(order, currentId, targetDayId) } },
      template,
    };
  }

  const byId = Object.fromEntries(program.days.map(d => [d.id, d]));
  const overrides = { ...program.cycleOrderOverrides };
  if (overrides[cycle]) overrides[cycle] = swapIds(overrides[cycle], currentId, targetDayId);
  const nextProgram = {
    ...program,
    days: swapIds(program.days.map(d => d.id), currentId, targetDayId).map(id => byId[id]),
    cycleOrderOverrides: overrides,
  };

  if (scope === 'program') return { program: nextProgram, template };

  if (scope === 'template') {
    const tIds = template.days.map(d => d.id);
    if (!tIds.includes(currentId) || !tIds.includes(targetDayId)) return { program: nextProgram, template };
    const tById = Object.fromEntries(template.days.map(d => [d.id, d]));
    return { program: nextProgram, template: { ...template, days: swapIds(tIds, currentId, targetDayId).map(id => tById[id]) } };
  }

  throw new Error(`Unknown swap scope: ${scope}`);
}

// "Edit this program" (from Today): the program gets new days from the next workout on.
// This cycle, the days already done or skipped keep their places (even if removed now), so the
// log still lines up; the rest of the cycle follows the new order. Later cycles use the new days.
// If nothing is left this cycle, the program moves on to the next cycle (or finishes).
export function editProgramDays(program, days, now) {
  if (program.status === 'finished') return program;
  const { cycle, dayIndex } = program.position;
  const past = cycleOrder(program, cycle).slice(0, dayIndex);
  const pastSet = new Set(past);
  const ids = days.map(d => d.id);
  const order = [...past, ...ids.filter(id => !pastSet.has(id))];
  const overrides = Object.fromEntries(Object.entries(program.cycleOrderOverrides).filter(([c]) => Number(c) < cycle));
  if (order.length !== ids.length || order.some((id, i) => id !== ids[i])) overrides[cycle] = order;
  const next = { ...program, days, cycleOrderOverrides: overrides };
  if (dayIndex < order.length) return next;
  if (cycle < program.cycleCount) {
    return { ...next, position: { cycle: cycle + 1, dayIndex: 0 } };
  }
  return { ...next, status: 'finished', finishedAt: now };
}
