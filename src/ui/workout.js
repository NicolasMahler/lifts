// Workout logging (live) and session editing (History). Spec §10–13, mockup layout B.
import { html, useState, useMemo, useRef, useEffect } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { lastTime, prFlags } from '../core/history.js';
import { deloadTargets } from '../core/deload.js';
import { warmupAllowed } from '../core/warmup.js';
import { sessionVolume, isWorking } from '../core/calc.js';
import { completeSession } from '../core/program.js';
import { blankSet, cleanEntries, carriedWeight } from '../core/session.js';
import { Button, Header, NumberInput, fmt } from './components.js';
import { displayName } from '../core/equipment.js';
import { ExercisePicker } from './exercises.js';

const nowIso = () => new Date().toISOString();
const hasValue = (v) => v !== null && v !== undefined && v !== '';

function SetRow({ set, label, ghost, pr, rpeEnabled, onChange, onToggle, onDelete, enter, popPr, now, live }) {
  const canTick = set.done || ((hasValue(set.reps) || ghost?.reps != null) && (hasValue(set.weight) || ghost?.weight != null));
  // live workout: the next set to log is spotlighted (now); logged sets go quiet (done). Both stay editable.
  const cls = [rpeEnabled && 'rpe', enter && 'enter', now && 'now', live && set.done && 'done'].filter(Boolean).join(' ');
  return html`<div class="set ${cls}">
    ${now && html`<span class="now-label">Now · ${set.isWarmup ? 'Warm-up' : `Set ${label}`}</span>`}
    <span class="label ${set.isWarmup ? 'w' : ''}">${label}</span>
    <${NumberInput} label="Reps" value=${set.reps} placeholder=${ghost?.reps} onChange=${v => onChange({ reps: v })} />
    <div class="set-wrap ${pr ? 'is-pr' : ''}"><${NumberInput} label="Weight lb" step=${2.5} value=${set.weight} placeholder=${ghost?.weight} onChange=${v => onChange({ weight: v })} />
      ${pr && html`<span class="pr-tag ${popPr ? 'pop' : ''}">PR</span>`}</div>
    ${rpeEnabled && html`<${NumberInput} label="RPE" step=${0.5} value=${set.rpe} placeholder="RPE" onChange=${v => onChange({ rpe: v })} />`}
    <button class="chk ${set.done ? 'on' : ''}" disabled=${!canTick} onClick=${onToggle} aria-label=${set.done ? 'Untick set' : 'Log set'}>✓</button>
    ${onDelete && html`<button class="del" style="grid-column:1/-1;justify-self:end" onClick=${onDelete}>Delete set</button>`}
  </div>`;
}

function ExerciseCard({ entry, index, session, ctx, onEntry, onRemove, enter, current }) {
  // Rows are keyed by index (sets have no ids). A row just added by + Set / + Warm-up gets a
  // new generation in its key, so it mounts fresh and only it animates in.
  const gen = useRef({});
  const rowKey = (i) => `${i}:${gen.current[i] ?? 0}`;
  const [entered, setEntered] = useState(null); // index of the row just added
  const added = (i) => { gen.current[i] = (gen.current[i] ?? 0) + 1; setEntered(i); };
  // The set just ticked: its PR tag (if it is one) pops; PRs already showing never move.
  const [ticked, setTicked] = useState(null);
  useEffect(() => {
    if (entered === null && ticked === null) return;
    const t = setTimeout(() => { setEntered(null); setTicked(null); }, 300);
    return () => clearTimeout(t);
  }, [entered, ticked]);
  const { exercisesById, settings, mode } = ctx;
  const ex = exercisesById[entry.exerciseId];
  const canWarm = warmupAllowed(session.entries, index, exercisesById);
  const ghosts = session.isDeload ? (ctx.targets[entry.exerciseId] ?? []) : lastTime(ctx.priorSessions, entry.exerciseId);
  const warmCount = entry.sets.filter(s => s.isWarmup).length;

  const setSets = (sets) => onEntry({ ...entry, sets });
  const patchSet = (i, patch) => setSets(entry.sets.map((s, k) => {
    if (k !== i) return s;
    const next = { ...s, ...patch };
    if (next.done && (!hasValue(next.reps) || !hasValue(next.weight))) next.done = false;
    return next;
  }));
  const toggle = (i, ghost) => setSets(entry.sets.map((s, k) => {
    if (k !== i) return s;
    if (s.done) return { ...s, done: false };
    const next = { ...s, reps: s.reps ?? ghost?.reps ?? null, weight: s.weight ?? ghost?.weight ?? null, done: true };
    // Only stamp today's bodyweight on live workouts, never on a past session being edited.
    if (ex?.isBodyweight && settings.bodyweight != null && mode === 'live' && next.bodyweightAtTime == null) {
      next.bodyweightAtTime = settings.bodyweight;
    }
    return next;
  }));

  const nowIndex = current ? entry.sets.findIndex(x => !x.done) : -1;
  let working = 0;
  const shownWeights = []; // grey weight shown on each row so far, for carriedWeight
  const rows = entry.sets.map((s, i) => {
    // Grey values: last time's set; with no last-time weight, the weight typed in an earlier set
    // (carriedWeight); bodyweight exercises otherwise default to 0 added lb (a set then only needs reps).
    let ghost = s.isWarmup ? null : (ghosts[working] ?? null);
    if (!s.isWarmup && ghost?.weight == null) {
      const carried = carriedWeight(entry.sets, i, shownWeights);
      const weight = carried ?? (ex?.isBodyweight ? 0 : null);
      if (weight != null) ghost = { reps: ghost?.reps ?? null, weight };
    }
    shownWeights[i] = ghost?.weight ?? null;
    const label = s.isWarmup ? 'W' : String(++working);
    const earlierSets = entry.sets.slice(0, i).filter(isWorking);
    const pr = !session.isDeload && s.done && ex && (() => {
      const f = prFlags(s, ex, ctx.priorSessions, { earlierSets });
      return f.e1rm || f.weight;
    })();
    return html`<${SetRow} key=${rowKey(i)} set=${s} label=${label} ghost=${ghost} pr=${pr} rpeEnabled=${settings.rpeEnabled}
      onChange=${p => patchSet(i, p)} onToggle=${() => { if (!s.done) setTicked(i); toggle(i, ghost); }} popPr=${i === ticked}
      onDelete=${mode === 'edit' ? () => setSets(entry.sets.filter((_, k) => k !== i)) : null} enter=${i === entered}
      now=${i === nowIndex} live=${mode === 'live'} />`;
  });

  return html`<div class="card ${enter ? 'enter' : ''} ${current ? 'current' : ''}">
    <div class="ex-head"><h3>${ex ? displayName(ex) : 'Unknown exercise'}</h3>
      ${current ? html`<span class="label-sm acc">In progress</span>` : html`<span class="label-sm">${ex?.primaryMuscle ?? ''}</span>`}</div>
    ${ex?.isBodyweight && html`<div class="muted">Weight = added lb${settings.bodyweight == null ? '' : ` · bodyweight ${settings.bodyweight} lb`}</div>`}
    ${ex?.isBodyweight && settings.bodyweight == null && html`<div class="warn">Set your bodyweight in Settings</div>`}
    ${!canWarm && index > 0 && html`<div class="muted">No warm-ups: ${ex?.primaryMuscle} already warmed up earlier</div>`}
    <div class="set hdr ${settings.rpeEnabled ? 'rpe' : ''}"><span>Set</span><span>Reps</span><span>lb</span>${settings.rpeEnabled && html`<span>RPE</span>`}<span></span></div>
    ${rows}
    <div class="row" style="margin-top:4px">
      <button class="btn link" onClick=${() => { added(entry.sets.length); setSets([...entry.sets, blankSet()]); }}>+ Set</button>
      ${mode === 'live' && entry.sets.length > 0 && html`<button class="btn link" onClick=${() => setSets(entry.sets.slice(0, -1))}>− Set</button>`}
      ${canWarm && html`<button class="btn link" onClick=${() => {
        const sets = entry.sets.slice();
        sets.splice(warmCount, 0, { ...blankSet(), isWarmup: true });
        added(warmCount);
        setSets(sets);
      }}>+ Warm-up</button>`}
      <span class="spacer"></span>
      <button class="btn link ex-remove" onClick=${onRemove}>Remove</button>
    </div>
  </div>`;
}

// mode 'live': in-progress workout with Finish. mode 'edit': a past session from History.
export function SessionEditor({ sessionId, mode, onFinish, onBack }) {
  const data = useData();
  const { sessions, programs, exercisesById, settings, actions } = data;
  const session = sessions.find(s => s.id === sessionId);
  const [picking, setPicking] = useState(false);
  const [enteredId, setEnteredId] = useState(null); // exercise card just added
  useEffect(() => { if (!enteredId) return; const t = setTimeout(() => setEnteredId(null), 300); return () => clearTimeout(t); }, [enteredId]);
  const program = programs.find(p => p.id === session?.programId);

  const priorSessions = useMemo(() => sessions.filter(s =>
    s.id !== sessionId && (mode === 'live' || s.date < session?.date)), [sessions, sessionId, mode, session?.date]);
  const targets = useMemo(() => (session?.isDeload && program
    ? deloadTargets(program, priorSessions, session.dayId, settings) : {}), [session?.isDeload, program, priorSessions, settings]);

  if (!session) return html`<div class="screen"><p class="muted">Workout not found.</p><${Button} onClick=${onBack}>Back<//></div>`;

  const save = (patch) => actions.saveSession({ ...session, ...patch });
  const setEntries = (entries) => save({ entries });
  const dayName = program?.days.find(d => d.id === session.dayId)?.name ?? 'Workout';
  const ctx = { exercisesById, settings, mode, priorSessions, targets };
  // Live workout: the first exercise with an unticked set is the one in progress.
  const currentIndex = mode === 'live' ? session.entries.findIndex(e => e.sets.some(x => !x.done)) : -1;

  const finish = async () => {
    const entries = cleanEntries(session.entries);
    const now = nowIso();
    await actions.saveSession({ ...session, entries, inProgress: false, date: now });
    if (program) await actions.saveProgram(completeSession(program, { ...session, date: now }, now));
    onFinish();
  };
  const remove = async () => {
    if (!confirm('Delete this whole workout?')) return;
    await actions.deleteSession(session.id);
    if (program) await actions.saveProgram({
      ...program, dayLog: program.dayLog.map(l => (l.sessionId === session.id ? { ...l, sessionId: undefined } : l)),
    });
    onBack();
  };

  return html`<div class="screen">
    <${Header} eyebrow=${`${dayName} — Cycle ${session.cycle} / ${program?.cycleCount ?? '?'}${session.isDeload ? ' · Deload' : ''}${mode === 'live' ? '' : ` — ${new Date(session.date).toLocaleDateString()}`}`}
      title=${html`${fmt(sessionVolume(session, exercisesById))}<small class="vol-unit"> lb</small>`}>
      <div class="row">
        <span class="grow label-sm">Volume</span>
        <button class="btn link" onClick=${onBack}>${mode === 'live' ? 'Leave' : '‹ History'}</button>
      </div>
    <//>
    ${session.entries.map((entry, i) => html`<${ExerciseCard} key=${entry.exerciseId} entry=${entry} index=${i} session=${session} ctx=${ctx} enter=${entry.exerciseId === enteredId} current=${i === currentIndex}
      onEntry=${ne => setEntries(session.entries.map((e, k) => (k === i ? ne : e)))}
      onRemove=${() => confirm(`Remove ${exercisesById[entry.exerciseId] ? displayName(exercisesById[entry.exerciseId]) : 'this exercise'} from this workout?`) && setEntries(session.entries.filter((_, k) => k !== i))} />`)}
    <${Button} kind="ghost" class="block" onClick=${() => setPicking(true)}>+ Exercise<//>
    ${mode === 'live'
      ? html`<${Button} class="block" onClick=${finish}>Finish workout<//>`
      : html`<${Button} kind="danger" class="block" onClick=${remove}>Delete workout<//>`}
    <${ExercisePicker} open=${picking} onClose=${() => setPicking(false)} exclude=${session.entries.map(e => e.exerciseId)}
      onPick=${ex => { setEnteredId(ex.id); setEntries([...session.entries, { exerciseId: ex.id, sets: [blankSet(), blankSet(), blankSet()] }]); setPicking(false); }} />
  </div>`;
}

export const WorkoutScreen = ({ sessionId, onFinish, onBack }) =>
  html`<${SessionEditor} sessionId=${sessionId} mode="live" onFinish=${onFinish} onBack=${onBack} />`;
