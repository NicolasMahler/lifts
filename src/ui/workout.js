// Workout logging (live) and session editing (History). Spec §10–13, mockup layout B.
import { html, useState, useMemo, useRef, useEffect } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { lastTime, prFlags, isPr, lastNote } from '../core/history.js';
import { deloadTargets } from '../core/deload.js';
import { warmupAllowed } from '../core/warmup.js';
import { sessionVolume, isWorking } from '../core/calc.js';
import { completeSession, dayNameOf, programDay, dayHasExercise, replaceInProgram, replaceInTemplate, removeFromProgram, removeFromTemplate } from '../core/program.js';
import { blankSet, cleanEntries, carriedWeight, followGhosts, spotlight, replaceEntry, restoreSet, workoutLength, fmtLength } from '../core/session.js';
import { Button, Header, NumberInput, fmt, ExName, Sheet } from './components.js';
import { displayName, normalizeExercise } from '../core/equipment.js';
import { ExercisePicker } from './exercises.js';
import { swipeAxis, holdPage, rowOffset, rowRelease, rowArmed } from './swipe.js';
import { PlatesSheet } from './plates.js';

const nowIso = () => new Date().toISOString();
// An unticked set loses its tick time, so it no longer counts towards the workout's length.
const untick = ({ doneAt, ...s }) => ({ ...s, done: false });
const hasValue = (v) => v !== null && v !== undefined && v !== '';

const DEL_W = 88, GAP = 12;  // Delete button width, and the space between it and the row
const REVEAL = DEL_W + GAP;   // how far an open row sits left
const REMOVE_MS = 150;        // a deleted row slides out this long before it goes
const UNDO_MS = 5000;         // how long Undo stays up after a set is deleted

// How far a Replace reaches (asked after picking, in a live workout). Always this day only — never
// other days that happen to have the same exercise.
const REPLACE_SCOPES = [
  { scope: 'workout', label: 'This workout', sub: 'Just today' },
  { scope: 'program', label: 'This program', sub: 'This day, for every remaining cycle' },
  { scope: 'template', label: 'The program fully', sub: 'This day in the template too, so future programs get it' },
];
// The same reach for Remove. Without asking, a removed exercise would quietly come back next cycle.
const REMOVE_SCOPES = [
  { scope: 'workout', label: 'This workout', sub: 'Just today; it’s back next time' },
  { scope: 'program', label: 'This program', sub: 'Off this day for every remaining cycle' },
  { scope: 'template', label: 'The program fully', sub: 'Off this day in the template too, so future programs don’t have it' },
];
const WEIGHT_STEP = 5; // lb per tap of −5 / +5
const TAP_SLACK_PX = 16; // movement allowed in a tap that starts on a number box

// Swipe a set row left to show Delete behind it (live workouts and past sessions alike); swipe
// all the way (past 60%) to delete it straight away. One open row at a time: touching anywhere
// else closes it. Keyboard / screen reader: the Delete button is a real button; focusing it
// slides the row open.

function useRowSwipe(onDelete) {
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState(null); // finger dx while swiping, else null
  const [removing, setRemoving] = useState(false);
  const touch = useRef(null);
  const wrapRef = useRef(null);
  const deleteRef = useRef(onDelete);
  deleteRef.current = onDelete; // the timer below must delete from the latest sets, not the ones at swipe time
  const width = () => wrapRef.current?.clientWidth || 320;
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('touchstart', close, true);
    document.addEventListener('mousedown', close, true);
    return () => { document.removeEventListener('touchstart', close, true); document.removeEventListener('mousedown', close, true); };
  }, [open]);
  // Slide the row out, then delete it.
  useEffect(() => {
    if (!removing) return;
    const t = setTimeout(() => deleteRef.current(), REMOVE_MS);
    return () => clearTimeout(t);
  }, [removing]);
  const onTouchStart = (e) => {
    if (removing) return;
    if (touch.current || e.touches.length > 1) { touch.current = null; setDrag(null); return; }
    // Moving the caret in a field you're typing in never swipes; neither does pressing Delete.
    if (e.target === document.activeElement && e.target.matches('input') || e.target.closest('.set-del')) return;
    const t = e.touches[0];
    // A tap on a number box that drifts a little is still a tap: it needs more movement to swipe.
    const slack = e.target.matches('input') ? TAP_SLACK_PX : 0;
    touch.current = { x: t.clientX, y: t.clientY, t: e.timeStamp, axis: null, width: width(), slack };
  };
  const onTouchMove = (e) => {
    const s = touch.current;
    if (!s || e.touches.length > 1) return;
    const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.axis && Math.max(Math.abs(dx), Math.abs(dy)) < s.slack) return;
    if (!s.axis) s.axis = swipeAxis(dx, dy);
    if (e.cancelable && holdPage(dx, dy, s.axis)) e.preventDefault();
    if (s.axis === 'x') setDrag(dx);
  };
  const onTouchEnd = (e) => {
    const s = touch.current;
    touch.current = null;
    setDrag(null);
    if (!s || s.axis !== 'x' || e.type === 'touchcancel') return;
    const dx = (e.changedTouches[0]?.clientX ?? s.x) - s.x;
    const action = rowRelease({ dx, dt: e.timeStamp - s.t, open, reveal: REVEAL, width: s.width });
    if (action === 'delete') setRemoving(true);
    else setOpen(action === 'open');
  };
  const w = touch.current?.width ?? width();
  const x = removing ? -w : drag === null ? (open ? -REVEAL : 0) : rowOffset(drag, open, REVEAL, w);
  const still = drag !== null ? ';transition:none' : '';
  return {
    open, setOpen, wrapRef, remove: () => setRemoving(true),
    handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd },
    // While open, a tap on the row just closes it (no accidental tick or focus).
    onClickCapture: (e) => { if (open && !e.target.closest('.set-del')) { e.preventDefault(); e.stopPropagation(); setOpen(false); } },
    // ...and a tap on one of its fields doesn't focus it (focus comes before the click).
    onFocusCapture: (e) => { if (open && e.target.matches('input')) { e.target.blur(); setOpen(false); } },
    style: `${x ? `transform:translateX(${x}px)` : ''}${still}`,
    // The button fills the space the row leaves (less the gap); past 60% it's "armed".
    delStyle: `width:${removing ? w : Math.max(DEL_W, -x - GAP)}px${still}`,
    armed: removing || (drag !== null && rowArmed(x, w)),
  };
}

function SetRow({ set, label, ghost, pr, rpeEnabled, onChange, onToggle, onDelete, enter, popPr, now, live }) {
  const sw = useRowSwipe(onDelete);
  // Boxes with nothing from history show a grey 0 so they're easy to see; that 0 is only a hint —
  // it isn't a ghost value, so ✓ stays off until something is typed (no accidental 0 × 0 sets).
  const canTick = set.done || ((hasValue(set.reps) || ghost?.reps != null) && (hasValue(set.weight) || ghost?.weight != null));
  // −5 / +5 on the Now set: from the typed weight, else the grey one (the first tap makes it yours).
  const stepWeight = (d) => {
    const from = hasValue(set.weight) ? set.weight : (ghost?.weight ?? 0);
    onChange({ weight: Math.max(0, from + d) });
  };
  // live workout: the next set to log is spotlighted (now); logged sets go quiet (done). Both stay editable.
  const cls = [rpeEnabled && 'rpe', now && 'now', live && set.done && 'done'].filter(Boolean).join(' ');
  // Mouse / trackpad can't swipe, so they get a plain "Delete set" link (.pointer-only);
  // keyboard and screen readers use the .set-del button behind the row.
  return html`<div class="set-swipe ${now ? 'now' : ''} ${sw.open ? 'open' : ''} ${enter ? 'enter' : ''}" ref=${sw.wrapRef} ...${sw.handlers} onClickCapture=${sw.onClickCapture} onFocusCapture=${sw.onFocusCapture}>
    <div class="set ${cls}" style=${sw.style}>
    ${now && html`<span class="now-label">Now · ${set.isWarmup ? 'Warm-up' : `Set ${label}`}</span>`}
    <span class="label ${set.isWarmup ? 'w' : ''}">${label}</span>
    <div class="set-wrap ${pr ? 'is-pr' : ''}">${now
      ? html`<div class="wt-step">
          <button class="wt-btn minus" aria-label="Weight minus 5 lb" onClick=${() => stepWeight(-WEIGHT_STEP)}>−5</button>
          <${NumberInput} fit label="Weight lb" value=${set.weight} placeholder=${ghost?.weight ?? 0} onChange=${v => onChange({ weight: v })} />
          <button class="wt-btn plus" aria-label="Weight plus 5 lb" onClick=${() => stepWeight(WEIGHT_STEP)}>+5</button>
        </div>`
      : html`<${NumberInput} label="Weight lb" value=${set.weight} placeholder=${ghost?.weight ?? 0} onChange=${v => onChange({ weight: v })} />`}
      ${pr && html`<span class="pr-tag ${popPr ? 'pop' : ''}">PR</span>`}</div>
    <${NumberInput} label="Reps" value=${set.reps} placeholder=${ghost?.reps ?? 0} onChange=${v => onChange({ reps: v })} />
    ${rpeEnabled && html`<${NumberInput} label="RPE" step=${0.5} value=${set.rpe} placeholder="RPE" onChange=${v => onChange({ rpe: v })} />`}
    <button class="chk ${set.done ? 'on' : ''}" disabled=${!canTick} onClick=${onToggle} aria-label=${set.done ? 'Untick set' : 'Log set'}>✓</button>
    <button class="del pointer-only" style="grid-column:1/-1;justify-self:end" tabindex="-1" aria-hidden="true" onClick=${onDelete}>Delete set</button>
  </div>
    <button class="set-del ${sw.armed ? 'armed' : ''}" style=${sw.delStyle} aria-label=${`Delete ${set.isWarmup ? 'warm-up' : `set ${label}`}`}
      onFocus=${() => sw.setOpen(true)} onBlur=${() => sw.setOpen(false)} onClick=${sw.remove}>Delete</button>
  </div>`;
}

// Grey values for each row: last time's set; with no last-time weight, the weight typed in an
// earlier set (carriedWeight); bodyweight exercises otherwise default to 0 added lb (a set then
// only needs reps). Warm-ups get none.
function rowGhosts(entry, ghosts, ex) {
  let working = 0;
  const base = entry.sets.map(s => (s.isWarmup ? null : (ghosts[working++] ?? null)));
  // A typed weight that differs from last time moves the grey numbers with it (core/session.js).
  const followed = followGhosts(entry.sets, base, { adjustReps: !ex?.isBodyweight });
  const shownWeights = []; // grey weight shown on each row so far, for carriedWeight
  return entry.sets.map((s, i) => {
    let ghost = followed[i];
    if (!s.isWarmup && ghost?.weight == null) {
      const carried = carriedWeight(entry.sets, i, shownWeights);
      const weight = carried ?? (ex?.isBodyweight ? 0 : null);
      if (weight != null) ghost = { reps: ghost?.reps ?? null, weight };
    }
    shownWeights[i] = ghost?.weight ?? null;
    return ghost;
  });
}
const entryGhosts = (entry, session, ctx) => (session.isDeload ? (ctx.targets[entry.exerciseId] ?? []) : lastTime(ctx.priorSessions, entry.exerciseId, { dayId: session.dayId }));

function ExerciseCard({ entry, index, session, ctx, onEntry, onRemove, onReplace, enter, nowSet = -1 }) {
  const current = nowSet >= 0;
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
  // Note: today's, else last time's in grey. The field shows once there is either, or after + Note.
  // × removes the note: saved as '' so last time's stops carrying on (core/history.js lastNote).
  const ghostNote = useMemo(() => lastNote(ctx.priorSessions, entry.exerciseId), [ctx.priorSessions, entry.exerciseId]);
  const [noteOpen, setNoteOpen] = useState(false);
  const noteRef = useRef(null), plusRef = useRef(null);
  // Removed with × in this workout (or saved that way): last time's note stays hidden, even after
  // typing a new note and deleting it again.
  const [removedHere, setRemovedHere] = useState(() => entry.note === '');
  const removed = removedHere || entry.note === '';
  const ghost = removed ? null : ghostNote;
  const showNote = noteOpen || hasValue(entry.note) || ghost != null;
  const withNote = (note) => { const { note: _, ...rest } = entry; return note === undefined ? rest : { ...rest, note }; };
  // Typing keeps the field open, so clearing the last character doesn't remove the field under the finger.
  // Emptied by hand, last time's note shows again, unless it was removed in this workout.
  const setNote = (v) => { setNoteOpen(true); onEntry(withNote(v !== '' ? v : removed ? '' : undefined)); };
  const removeNote = () => { setNoteOpen(false); setRemovedHere(true); onEntry(withNote('')); requestAnimationFrame(() => plusRef.current?.focus()); };
  // The field is always in the page (collapsed until needed) so + Note can focus it within the tap:
  // iOS only opens the keyboard for a focus made during the tap itself.
  const addNote = () => { noteRef.current?.focus(); setNoteOpen(true); };
  const ghosts = rowGhosts(entry, entryGhosts(entry, session, ctx), ex);
  const warmCount = entry.sets.filter(s => s.isWarmup).length;

  const setSets = (sets) => onEntry({ ...entry, sets });
  const patchSet = (i, patch) => setSets(entry.sets.map((s, k) => {
    if (k !== i) return s;
    const next = { ...s, ...patch };
    if (next.done && (!hasValue(next.reps) || !hasValue(next.weight))) return untick(next);
    return next;
  }));
  const toggle = (i, ghost) => setSets(entry.sets.map((s, k) => {
    if (k !== i) return s;
    if (s.done) return untick(s);
    const next = { ...s, reps: s.reps ?? ghost?.reps ?? null, weight: s.weight ?? ghost?.weight ?? null, done: true };
    // Tick time, for the workout's length (core/session.js workoutLength). Live workouts only:
    // ticking while editing a past session happens long after the workout.
    if (mode === 'live') next.doneAt = nowIso();
    // Only stamp today's bodyweight on live workouts, never on a past session being edited.
    if (ex?.isBodyweight && settings.bodyweight != null && mode === 'live' && next.bodyweightAtTime == null) {
      next.bodyweightAtTime = settings.bodyweight;
    }
    return next;
  }));

  // Rows below a deleted one move up a slot: give them fresh keys so none inherits the
  // deleted row's open swipe (or anything else held in the row).
  const remove = (i, name) => {
    for (let k = i; k < entry.sets.length; k++) gen.current[k] = (gen.current[k] ?? 0) + 1;
    setEntered(null); setTicked(null); // their indices now point at other rows
    setSets(entry.sets.filter((_, k) => k !== i));
    ctx.onSetDeleted?.({ exerciseId: entry.exerciseId, index: i, set: entry.sets[i], name });
  };
  const nowIndex = nowSet;
  let working = 0;
  const rows = entry.sets.map((s, i) => {
    const ghost = ghosts[i];
    const label = s.isWarmup ? 'W' : String(++working);
    const earlierSets = entry.sets.slice(0, i).filter(isWorking);
    const pr = !session.isDeload && s.done && ex && (() => {
      return isPr(prFlags(s, ex, ctx.priorSessions, { earlierSets }));
    })();
    return html`<${SetRow} key=${rowKey(i)} set=${s} label=${label} ghost=${ghost} pr=${pr} rpeEnabled=${settings.rpeEnabled}
      onChange=${p => patchSet(i, p)} onToggle=${() => { if (!s.done) setTicked(i); toggle(i, ghost); }} popPr=${i === ticked}
      onDelete=${() => remove(i, s.isWarmup ? 'Warm-up' : `Set ${label}`)} enter=${i === entered}
      now=${i === nowIndex} live=${mode === 'live'} />`;
  });

  return html`<div class="card ${enter ? 'enter' : ''} ${current ? 'current' : ''}">
    <div class="ex-head"><h3><${ExName} ex=${ex} all=${exercisesById} /></h3>
      <span class="label-sm">${current && html`<span class="acc">In progress</span> · `}${ex?.primaryMuscle ?? ''}</span></div>
    <div class="note-field ${showNote ? '' : 'collapsed'}" aria-hidden=${showNote ? null : 'true'}><span class="label-sm">Note</span>
      <div class="note-line">
        <div class="note-grow" data-v=${entry.note || ghost || 'Seat height, grip, how it felt…'}>
          <textarea class="note" rows="1" maxlength="200" enterkeyhint="done" ref=${noteRef} tabindex=${showNote ? null : '-1'}
            aria-label=${`Note for ${ex ? displayName(ex, exercisesById) : 'this exercise'}`}
            value=${entry.note ?? ''} placeholder=${ghost ?? 'Seat height, grip, how it felt…'}
            onInput=${e => setNote(e.currentTarget.value.replace(/\s*\n\s*/g, ' '))}
            onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}></textarea>
        </div>
        ${showNote && html`<button class="note-x" aria-label="Remove note" onClick=${removeNote}>×</button>`}
      </div></div>
    ${ex?.isBodyweight && html`<div class="muted">Weight = added lb${settings.bodyweight == null ? '' : ` · bodyweight ${settings.bodyweight} lb`}</div>`}
    ${ex?.isBodyweight && settings.bodyweight == null && html`<div class="warn">Set your bodyweight in Settings</div>`}
    ${!canWarm && index > 0 && html`<div class="muted">No warm-ups: ${ex?.primaryMuscle} already warmed up earlier</div>`}
    <div class="set hdr ${settings.rpeEnabled ? 'rpe' : ''}"><span>Set</span><span>lb</span><span>Reps</span>${settings.rpeEnabled && html`<span>RPE</span>`}<span></span></div>
    ${rows}
    <div class="row" style="margin-top:4px">
      <button class="btn link" onClick=${() => { added(entry.sets.length); setSets([...entry.sets, blankSet()]); }}>+ Set</button>
      ${canWarm && html`<button class="btn link" onClick=${() => {
        const sets = entry.sets.slice();
        sets.splice(warmCount, 0, { ...blankSet(), isWarmup: true });
        added(warmCount);
        setSets(sets);
      }}>+ Warm-up</button>`}
      ${!showNote && html`<button class="btn link" ref=${plusRef} onClick=${addNote}>+ Note</button>`}
      <span class="spacer"></span>
      <button class="btn link ex-remove" onClick=${onReplace}>Replace</button>
      <button class="btn link ex-remove" onClick=${onRemove}>Remove</button>
    </div>
  </div>`;
}

// mode 'live': in-progress workout with Finish. mode 'edit': a past session from History.
export function SessionEditor({ sessionId, mode, onFinish, onBack, backLabel = '‹ Back' }) {
  const data = useData();
  const { sessions, programs, templates, exercisesById, settings, actions } = data;
  const session = sessions.find(s => s.id === sessionId);
  // The exercise picker: null = closed, 'add' = + Exercise, { replace: i } = swap exercise i.
  const [picker, setPicker] = useState(null);
  const [scopeAsk, setScopeAsk] = useState(null); // Replace: { i, from, ex } while asking how far it goes
  const [removeAsk, setRemoveAsk] = useState(null); // Remove: { i, exerciseId, kept } while asking how far it goes
  const [platesOpen, setPlatesOpen] = useState(false);
  const [enteredId, setEnteredId] = useState(null); // exercise card just added
  useEffect(() => { if (!enteredId) return; const t = setTimeout(() => setEnteredId(null), 300); return () => clearTimeout(t); }, [enteredId]);
  // The last deleted set, offered back for a few seconds: { exerciseId, index, set, name }.
  const [undo, setUndo] = useState(null);
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), UNDO_MS); return () => clearTimeout(t); }, [undo]);
  const program = programs.find(p => p.id === session?.programId);
  // Reopening a live workout: jump (no animation) to the current set, so it isn't below the fold.
  // A fresh workout (nothing ticked yet) stays at the top.
  useEffect(() => {
    if (mode !== 'live' || !session?.entries.some(e => e.sets.some(x => x.done))) return;
    const raf = requestAnimationFrame(() => document.querySelector('.set-swipe.now')?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(raf);
  }, [sessionId]);

  const priorSessions = useMemo(() => sessions.filter(s =>
    s.id !== sessionId && (mode === 'live' || s.date < session?.date)), [sessions, sessionId, mode, session?.date]);
  const targets = useMemo(() => (session?.isDeload && program
    ? deloadTargets(program, priorSessions, session.dayId, settings) : {}), [session?.isDeload, program, priorSessions, settings]);

  if (!session) return html`<div class="screen"><p class="muted">Workout not found.</p><${Button} onClick=${onBack}>Back<//></div>`;

  const save = (patch) => actions.saveSession({ ...session, ...patch });
  const setEntries = (entries) => save({ entries });
  const dayName = dayNameOf(program, session.dayId) ?? 'Workout';
  const ctx = { exercisesById, settings, mode, priorSessions, targets, onSetDeleted: (u) => setUndo({ ...u, id: Date.now() }) };
  // Undo puts the set back where it was; no Undo once its exercise has been removed.
  const restored = undo && restoreSet(session.entries, undo);
  const restore = () => { setEntries(restored); setUndo(null); };
  // Live workout: spotlight the set after the last one ticked (core/session.js spotlight).
  const now = mode === 'live' ? spotlight(session.entries) : null;
  // The Plates sheet starts at the Now set's weight (typed, else the grey one) and offers "Use …
  // for set N" only when it is a barbell lift; otherwise it starts at the bar with no Use button,
  // since a dumbbell or added weight isn't a bar total.
  const nowEntry = now ? session.entries[now.entry] : null;
  const nowEx = nowEntry ? exercisesById[nowEntry.exerciseId] : null;
  const barbellNow = nowEx && normalizeExercise(nowEx).equipment === 'Barbell';
  const nowSetObj = barbellNow ? nowEntry.sets[now.set] : null;
  const plateStart = !nowSetObj ? null : hasValue(nowSetObj.weight) ? nowSetObj.weight
    : (nowSetObj.isWarmup ? null : rowGhosts(nowEntry, entryGhosts(nowEntry, session, ctx), nowEx)[now.set]?.weight ?? null);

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

  const nameOf = (id) => (exercisesById[id] ? displayName(exercisesById[id], exercisesById) : 'this exercise');
  const replacing = picker?.replace != null ? session.entries[picker.replace] : null;
  // Replace asks before the picker opens (so cancelling has no side effects): sets that are ticked
  // or have numbers typed in go with the old exercise, the same rule Finish uses to keep a set.
  const askReplace = (i) => {
    const e = session.entries[i];
    const kept = e.sets.filter(x => x.done || hasValue(x.reps) || hasValue(x.weight)).length;
    if (kept && !confirm(`Replace ${nameOf(e.exerciseId)}? Its ${kept} ${kept === 1 ? 'set' : 'sets'} with numbers will be removed.`)) return;
    setPicker({ replace: i });
  };
  // Swap it in this workout: the new exercise takes the old one's place, with as many empty sets.
  const replaceHere = (i, ex) => {
    setUndo(null); // a pending "set deleted · Undo" belonged to the old exercise
    setEnteredId(ex.id);
    setEntries(session.entries.map((e, k) => (k === i ? replaceEntry(e, ex.id) : e)));
  };
  // After picking: in a live workout whose program day has the old exercise, ask how far it goes.
  const applyScope = async (scope) => {
    const { i, from, ex } = scopeAsk;
    setScopeAsk(null);
    replaceHere(i, ex);
    if (scope === 'workout') return;
    const change = { dayId: session.dayId, from, to: ex.id };
    // A failed save shows the app's save-error banner; today's workout is already changed.
    await actions.saveProgram(replaceInProgram(program, change)).catch(() => {});
    const template = templates.find(t => t.id === program.templateId);
    if (scope === 'template' && template) await actions.saveTemplate(replaceInTemplate(template, change)).catch(() => {});
  };
  // Remove: in a live workout whose program day has the exercise (and something else, so the day
  // isn't left empty), ask how far it goes; otherwise it's just this workout, after a confirm.
  const keptSets = (e) => e.sets.filter(x => x.done || hasValue(x.reps) || hasValue(x.weight)).length;
  const removeHere = (i) => setEntries(session.entries.filter((_, k) => k !== i));
  const askRemove = (i) => {
    const e = session.entries[i];
    const day = mode === 'live' && program ? programDay(program, session.cycle, session.dayId) : null;
    if (day && day.exercises.length > 1 && day.exercises.some(x => x.exerciseId === e.exerciseId)) {
      setRemoveAsk({ i, exerciseId: e.exerciseId, kept: keptSets(e) });
    } else if (confirm(`Remove ${nameOf(e.exerciseId)} from this workout?`)) removeHere(i);
  };
  const applyRemove = async (scope) => {
    const { i, exerciseId } = removeAsk;
    setRemoveAsk(null);
    if (session.entries[i]?.exerciseId !== exerciseId) return; // the list changed while asking
    removeHere(i);
    if (scope === 'workout') return;
    const change = { dayId: session.dayId, exerciseId };
    await actions.saveProgram(removeFromProgram(program, change)).catch(() => {});
    const template = templates.find(t => t.id === program.templateId);
    if (scope === 'template' && template) await actions.saveTemplate(removeFromTemplate(template, change)).catch(() => {});
  };
  const pick = (ex) => {
    if (replacing) {
      const from = replacing.exerciseId;
      if (mode === 'live' && program && dayHasExercise(program, session.cycle, session.dayId, from)) setScopeAsk({ i: picker.replace, from, ex });
      else replaceHere(picker.replace, ex);
    } else {
      setEnteredId(ex.id);
      setEntries([...session.entries, { exerciseId: ex.id, sets: [blankSet(), blankSet(), blankSet()] }]);
    }
    setPicker(null);
  };

  const length = workoutLength(session);
  return html`<div class="screen ${restored ? 'has-undo' : ''}">
    <${Header} eyebrow=${`${dayName} — Cycle ${session.cycle} / ${program?.cycleCount ?? '?'}${session.isDeload ? ' · Deload' : ''}${mode === 'live' ? '' : ` — ${new Date(session.date).toLocaleDateString()}`}`}
      title=${html`${fmt(sessionVolume(session, exercisesById))}<small class="vol-unit"> lb</small>`}>
      <div class="row">
        <span class="grow label-sm">Volume${length != null && mode !== 'live' ? ` · ${fmtLength(length)}` : ''}</span>
        ${mode === 'live' && html`<button class="btn link acc-link" onClick=${() => setPlatesOpen(true)}>Plates</button>`}
        <button class="btn link" onClick=${onBack}>${mode === 'live' ? 'Leave' : backLabel}</button>
      </div>
    <//>
    ${session.entries.map((entry, i) => html`<${ExerciseCard} key=${entry.exerciseId} entry=${entry} index=${i} session=${session} ctx=${ctx} enter=${entry.exerciseId === enteredId} nowSet=${now?.entry === i ? now.set : -1}
      onEntry=${ne => setEntries(session.entries.map((e, k) => (k === i ? ne : e)))}
      onRemove=${() => askRemove(i)}
      onReplace=${() => askReplace(i)} />`)}
    <${Button} kind="ghost" class="block" onClick=${() => setPicker('add')}>+ Exercise<//>
    ${mode === 'live'
      ? html`<${Button} class="block" onClick=${finish}>Finish workout<//>`
      : html`<${Button} kind="danger" class="block" onClick=${remove}>Delete workout<//>`}
    <${ExercisePicker} open=${!!picker} onClose=${() => setPicker(null)} exclude=${session.entries.map(e => e.exerciseId)}
      title=${replacing ? `Replace ${nameOf(replacing.exerciseId)}` : 'Add exercise'} onPick=${pick} />
    <${Sheet} open=${!!scopeAsk} onClose=${() => setScopeAsk(null)}>
      ${scopeAsk && html`<div class="title">Replace ${nameOf(scopeAsk.from)}</div>
        <div class="muted">with ${displayName(scopeAsk.ex, exercisesById)}</div>
        ${REPLACE_SCOPES.filter(o => o.scope !== 'template' || templates.some(t => t.id === program?.templateId)).map(o => html`<button class="opt" onClick=${() => applyScope(o.scope)}><b>${o.label}</b><span class="muted">${o.sub}</span></button>`)}
        <${Button} kind="ghost" class="block" onClick=${() => setScopeAsk(null)}>Cancel<//>`}
    <//>
    <${Sheet} open=${!!removeAsk} onClose=${() => setRemoveAsk(null)}>
      ${removeAsk && html`<div class="title">Remove ${nameOf(removeAsk.exerciseId)}</div>
        ${removeAsk.kept > 0 && html`<div class="muted">Its ${removeAsk.kept} ${removeAsk.kept === 1 ? 'set' : 'sets'} with numbers will be removed from today.</div>`}
        ${REMOVE_SCOPES.filter(o => o.scope !== 'template' || templates.some(t => t.id === program?.templateId)).map(o => html`<button class="opt" onClick=${() => applyRemove(o.scope)}><b>${o.label}</b><span class="muted">${o.sub}</span></button>`)}
        <${Button} kind="ghost" class="block" onClick=${() => setRemoveAsk(null)}>Cancel<//>`}
    <//>
    ${mode === 'live' && html`<${PlatesSheet} open=${platesOpen} onClose=${() => setPlatesOpen(false)}
      start=${plateStart} name=${barbellNow ? displayName(nowEx, exercisesById) : null}
      useFor=${barbellNow ? (nowEntry.sets[now.set].isWarmup ? 'the warm-up' : `set ${nowEntry.sets.slice(0, now.set + 1).filter(x => !x.isWarmup).length}`) : null}
      onUse=${barbellNow ? (w) => setEntries(session.entries.map((e, i) => (i !== now.entry ? e
        : { ...e, sets: e.sets.map((s, k) => (k === now.set ? { ...s, weight: w } : s)) }))) : null} />`}
    ${restored && html`<div class="undo-bar" role="status" key=${undo.id}>
      <span>${undo.name} deleted</span><button class="btn link" onClick=${restore}>Undo</button>
    </div>`}
  </div>`;
}

export const WorkoutScreen = ({ sessionId, onFinish, onBack }) =>
  html`<${SessionEditor} sessionId=${sessionId} mode="live" onFinish=${onFinish} onBack=${onBack} />`;
