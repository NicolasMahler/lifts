// Shown once after Finish workout: time, volume, sets, how it compares with last time, new
// records and each exercise's best set against last time (core/summary.js).
import { html, useMemo } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { workoutSummary } from '../core/summary.js';
import { fmtLength } from '../core/session.js';
import { displayName } from '../core/equipment.js';
import { Button, Header, fmt } from './components.js';

const shortDate = (iso) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
const num = (n) => String(Math.round(n * 100) / 100);
// "235 × 5"; bodyweight exercises: "BW × 10" or "BW+25 × 8" (the typed weight is added lb).
export function fmtSet(set, ex) {
  const w = set.weight ?? 0;
  const weight = ex?.isBodyweight ? (w ? `BW+${num(w)}` : 'BW') : num(w);
  return `${weight} × ${set.reps ?? 0}`;
}

function compareLine(previous, dayName) {
  if (!previous) return `First ${dayName} in this program`;
  const parts = [];
  const { volumePct: p, lengthDiff: d } = previous;
  if (p != null) parts.push(p === 0 ? `Same volume as last ${dayName}` : `Volume ${p > 0 ? '+' : '−'}${Math.abs(p)}% on last ${dayName}`);
  else parts.push(`Last ${dayName}`);
  parts[0] += ` (${shortDate(previous.date)})`;
  if (d != null) parts.push(d === 0 ? 'same time' : `${Math.abs(d)} min ${d > 0 ? 'longer' : 'shorter'}`);
  return parts.join(' · ');
}

export function WorkoutSummary({ sessionId, onDone }) {
  const { sessions, programs, exercisesById } = useData();
  const session = sessions.find(s => s.id === sessionId);
  const sum = useMemo(() => session && workoutSummary({ session, sessions, exercisesById }), [session, sessions, exercisesById]);
  if (!session) return html`<div class="screen"><p class="muted">Workout not found.</p><${Button} onClick=${onDone}>Back to Today<//></div>`;

  const program = programs.find(p => p.id === session.programId);
  const dayName = program?.days.find(d => d.id === session.dayId)?.name ?? 'Workout';
  const name = (id) => (exercisesById[id] ? displayName(exercisesById[id], exercisesById) : 'Unknown');
  const n = sum.records.length;

  return html`<div class="screen summary">
    <${Header} eyebrow=${`${dayName} — Cycle ${session.cycle} / ${program?.cycleCount ?? '?'}${session.isDeload ? ' · Deload' : ''} · Finished`}
      title=${html`Done<span class="acc">.</span>`} />
    <div class="today-stats">
      <div><span class="label-sm">Time</span><b>${sum.length == null ? '—' : fmtLength(sum.length)}</b></div>
      <div><span class="label-sm">Volume lb</span><b>${fmt(sum.volume)}</b></div>
      <div><span class="label-sm">Sets</span><b>${sum.sets}</b></div>
    </div>
    <p class="muted sum-compare">${compareLine(sum.previous, dayName)}</p>
    ${n > 0 && html`<h2 class="acc-rule">${n} new record${n === 1 ? '' : 's'}</h2>
      ${sum.records.map(r => html`<div class="sum-row"><span class="grow">${name(r.exerciseId)}</span>
        <b>${fmtSet(r.set, exercisesById[r.exerciseId])}</b><span class="pr-mark">PR</span></div>`)}`}
    ${sum.bests.length > 0 && html`<h2>Best set vs last time</h2>
      ${sum.bests.map(b => html`<div class="sum-row"><span class="grow">${name(b.exerciseId)}</span>
        <span>${fmtSet(b.set, exercisesById[b.exerciseId])}</span><span class="chg">${b.change ?? 'first time'}</span></div>`)}`}
    <${Button} class="block" onClick=${onDone}>Back to Today<//>
  </div>`;
}
