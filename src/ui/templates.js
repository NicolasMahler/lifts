// Template list and editor. Spec §7, §13.
import { html, useState, useRef, useEffect, useLayoutEffect } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { uid } from '../core/ids.js';
import { Button, Header, Stepper, Sheet, ScreenSwap } from './components.js';
import { ExercisePicker, ExerciseLibrary } from './exercises.js';
import { swipeAxis, swipeStep, holdPage } from './swipe.js';
import { moveItem } from './reorder.js';
import { useDragReorder } from './dragList.js';
import { ExerciseList, DaysLibrary, SavedDayEditor, HANDLE_ICON } from './days.js';
import { editProgramDays } from '../core/program.js';
import { useEdgeSwipeBack } from './edgeBack.js';
import { linkedSource, dayDiffers, pasteDay, savedDayFrom, copyName, addedHere } from '../core/days.js';

const MIN_CYCLES = 6, MAX_CYCLES = 12;
// The halves of the tab's title switch (owner: "Programs | Days | Exercises").
const HALVES = [['templates', 'Programs'], ['days', 'Days'], ['exercises', 'Exercises']];

const newTemplate = () => ({ id: uid(), name: '', cycleCount: 8, deload: true, days: [] });
const dayLabel = (d) => d.name || (d.isRest ? 'Rest' : 'Untitled');
const newDay = (isRest, n) => ({ id: uid(), name: isRest ? 'Rest' : `Day ${n}`, isRest, exercises: [] });
const move = (list, i, d) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = list.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

function DayEditor({ day, index, onChange, onMove, onDelete, onAddExercise, exercisesById, first, last }) {
  const { days: savedDays, actions } = useData();
  // The day as it was before a paste; "Undo paste" is offered while the day is still exactly as pasted.
  const [beforePaste, setBeforePaste] = useState(null);
  const setEx = (exercises) => onChange({ ...day, exercises });
  // A day pasted from (or saved as) a saved day remembers it; it's marked, and when its exercises
  // differ, the change can go back to the saved day, into a new one, or stay here only.
  const source = linkedSource(day, savedDays);
  const differs = !!source && dayDiffers(day, source);
  const paste = (sd) => { setBeforePaste({ day, pastedId: sd.id }); onChange(pasteDay(day, sd)); };
  const undoPaste = () => { onChange(beforePaste.day); setBeforePaste(null); };
  const saveAsNew = async () => {
    const sd = savedDayFrom({ ...day, name: copyName(day.name.trim() || 'Untitled', savedDays) }, uid());
    setBeforePaste(null);
    onChange({ ...day, sourceDayId: sd.id }); // link now, from this render's day, before the save's await
    await actions.saveDay(sd);
  };
  const updateSaved = () => {
    setBeforePaste(null);
    actions.saveDay({ ...source, exercises: day.exercises.map(x => ({ ...x })) });
  };
  const keepHere = () => { const { sourceDayId, ...rest } = day; setBeforePaste(null); onChange(rest); };
  const empty = !day.isRest && day.exercises.length === 0;
  // Rare actions (save as a day, delete) live behind ⋯; the card ends with the add row.
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const close = (e) => { if (!e.target.closest?.('.day-more, .day-menu')) setMenu(false); };
    document.addEventListener('touchstart', close, true);
    document.addEventListener('mousedown', close, true);
    return () => { document.removeEventListener('touchstart', close, true); document.removeEventListener('mousedown', close, true); };
  }, [menu]);
  const canSave = !empty && !day.isRest && !source;
  return html`<div class="day-card">
    <div class="day-card-head">
      <span class="label-sm">Day ${index + 1}${day.isRest ? ' · Rest' : ''}${source && html`<span class="acc"> · Saved day${differs ? ' · changed here' : ''}</span>`}</span>
      <span class="spacer"></span>
      <button class="btn ghost sm pointer-only" disabled=${first} onClick=${() => onMove(-1)} aria-label="Move day earlier">←</button>
      <button class="btn ghost sm pointer-only" disabled=${last} onClick=${() => onMove(1)} aria-label="Move day later">→</button>
      <button class="btn ghost sm day-more" aria-label="More for this day" aria-expanded=${menu} onClick=${() => setMenu(!menu)}>⋯</button>
    </div>
    ${menu && html`<div class="day-menu">
      ${canSave && html`<button onClick=${() => { setMenu(false); saveAsNew(); }}>Save as day</button>`}
      <button class="danger" onClick=${() => { setMenu(false); onDelete(); }}>Delete day</button>
    </div>`}
    <input class="text day-name" value=${day.name} onInput=${e => onChange({ ...day, name: e.currentTarget.value })} aria-label="Day name" />
    ${day.isRest
      ? html`<div class="muted" style="margin-top:12px">Rest day — nothing to log.</div>`
      : html`<div style="margin-top:6px">
          ${empty && html`<div class="muted" style="padding:12px 0">No exercises yet.</div>`}
          <${ExerciseList} exercises=${day.exercises} exercisesById=${exercisesById} onChange=${setEx}
            tagged=${differs ? addedHere(day, source) : null} />
          <button class="add-row" onClick=${onAddExercise}><span class="acc">+</span>Add exercise</button>
          ${beforePaste && source?.id === beforePaste.pastedId && !differs && html`<div class="row"><button class="btn link ex-remove" onClick=${undoPaste}>Undo paste</button></div>`}
          ${empty && savedDays.length > 0 && html`<div class="paste-days">
            <div class="label-sm">Or paste a saved day</div>
            <div class="paste-chips">${[...savedDays].sort((a, b) => a.name.localeCompare(b.name)).map(sd => html`<button class="chip" onClick=${() => paste(sd)}>${sd.name || 'Untitled'}</button>`)}</div>
          </div>`}
          ${differs && html`<div class="day-diff">
            <div class="muted">This day differs from the saved “${source.name}”.</div>
            <div class="row">
              <button class="btn link" onClick=${updateSaved}>Update saved day</button>
              <button class="btn link" onClick=${saveAsNew}>Save as new day</button>
              <button class="btn link ex-remove" onClick=${keepHere}>Keep here only</button>
            </div>
          </div>`}
        </div>`}
  </div>`;
}

// Days as a horizontal carousel: swipe left/right between days, or tap a day in the strip.
// Swipes are handled here (not native scroll-snap) so one swipe moves exactly one day,
// and only a clearly horizontal drag counts; anything else scrolls the page.
// The track's height follows the visible day so short days don't leave a gap.
function DayCarousel({ days, setDays, exercisesById, focusId, onFocused }) {
  const railRef = useRef(null);
  const stripRef = useRef(null);
  const touch = useRef(null);
  // The visible day is tracked by id, so reordering or editing never shows a different day.
  const [activeId, setActiveId] = useState(days[0]?.id ?? null);
  const [drag, setDrag] = useState(0);
  const [height, setHeight] = useState(null);
  // The exercise picker lives outside the moving rail: a CSS transform on an ancestor would
  // trap its full-screen sheet inside the day card.
  const [pickingFor, setPickingFor] = useState(null);
  const last = Math.max(0, days.length - 1);
  const lastIdx = useRef(0);
  const found = days.findIndex(d => d.id === activeId);
  const idx = found >= 0 ? found : Math.min(lastIdx.current, last);
  // Same day, new slot (it was reordered): jump there without sliding past other days.
  const prev = useRef({ id: null, idx: 0 });
  const instant = prev.current.id === days[idx]?.id && prev.current.idx !== idx;
  useLayoutEffect(() => { prev.current = { id: days[idx]?.id, idx }; lastIdx.current = idx; });
  const goTo = (i) => setActiveId(days[Math.max(0, Math.min(last, i))]?.id ?? null);

  const onTouchStart = (e) => {
    // A second finger cancels the swipe and springs back.
    if (touch.current || e.touches.length > 1) { touch.current = null; setDrag(0); return; }
    // Dragging in a text field moves the caret or selects text, never the carousel.
    if (e.target.closest('input, textarea, select, .handle')) return;
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, t: e.timeStamp, axis: null, width: e.currentTarget.clientWidth };
  };
  const onTouchMove = (e) => {
    const s = touch.current;
    if (!s || e.touches.length > 1) return;
    const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.axis) s.axis = swipeAxis(dx, dy);
    if (e.cancelable && holdPage(dx, dy, s.axis)) e.preventDefault();
    if (s.axis !== 'x') return;
    // Resist at the first and last day.
    const edge = (idx === 0 && dx > 0) || (idx === last && dx < 0);
    setDrag(edge ? dx / 3 : dx);
  };
  const onTouchEnd = (e) => {
    const s = touch.current;
    touch.current = null;
    setDrag(0);
    if (!s || s.axis !== 'x' || e.type === 'touchcancel') return;
    const dx = (e.changedTouches[0]?.clientX ?? s.x) - s.x;
    goTo(idx + swipeStep({ dx, dt: e.timeStamp - s.t, width: s.width }));
  };

  // Show a newly added day.
  useEffect(() => {
    if (!focusId) return;
    setActiveId(focusId);
    onFocused();
  }, [focusId]);

  // Size the track to the visible slide.
  useLayoutEffect(() => {
    const slide = railRef.current?.children[idx];
    if (!slide) { setHeight(null); return; }
    const measure = () => setHeight(slide.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(slide);
    return () => ro.disconnect();
  }, [idx, days.length]);

  // Keep the visible day's tab in view by scrolling the strip sideways only — never the page.
  useLayoutEffect(() => {
    const strip = stripRef.current, tab = strip?.children[idx];
    if (!tab) return;
    const l = tab.offsetLeft, r = l + tab.offsetWidth;
    if (l < strip.scrollLeft) strip.scrollLeft = l;
    else if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth;
  }, [idx, days.length]);

  if (days.length === 0) return html`<p class="muted">No days yet. Add training and rest days above, in the order you'll do them.</p>`;

  const update = (nd) => setDays(days.map(x => (x.id === nd.id ? nd : x)));
  const remove = (i) => {
    const next = days.filter((_, k) => k !== i);
    setDays(next);
    setActiveId(next[Math.min(i, next.length - 1)]?.id ?? null);
  };
  const picking = days.find(d => d.id === pickingFor);
  const railStyle = `transform:translateX(calc(${-idx * 100}% + ${drag}px));${drag || instant ? 'transition:none' : ''}`;
  return html`<div class="day-carousel">
    <div class="day-strip" ref=${stripRef} role="tablist">
      ${days.map((d, i) => html`<button role="tab" aria-selected=${i === idx}
        class="day-tab ${i === idx ? 'on' : ''} ${d.isRest ? 'rest' : ''}" onClick=${() => goTo(i)}>
        <span class="n">${i + 1}</span>${dayLabel(d)}
      </button>`)}
    </div>
    <div class="day-track" style=${height ? `height:${height}px` : ''}
      onTouchStart=${onTouchStart} onTouchMove=${onTouchMove} onTouchEnd=${onTouchEnd} onTouchCancel=${onTouchEnd}>
      <div class="day-rail" ref=${railRef} style=${railStyle}>
        ${days.map((d, i) => html`<div class="day-slide" key=${d.id} aria-hidden=${i !== idx} inert=${i !== idx}>
          <${DayEditor} day=${d} index=${i} exercisesById=${exercisesById}
            first=${i === 0} last=${i === last}
            onChange=${update} onAddExercise=${() => setPickingFor(d.id)}
            onMove=${dir => setDays(move(days, i, dir))}
            onDelete=${() => remove(i)} />
        </div>`)}
      </div>
    </div>
    <div class="day-dots" aria-hidden="true">${days.map((_, i) => html`<span class=${i === idx ? 'on' : ''}></span>`)}</div>
    <${ExercisePicker} open=${!!picking} onClose=${() => setPickingFor(null)}
      exclude=${picking ? picking.exercises.map(x => x.exerciseId) : []}
      onPick=${ex => { update({ ...picking, exercises: [...picking.exercises, { exerciseId: ex.id, defaultSets: 3 }] }); setPickingFor(null); }} />
  </div>`;
}

// "Reorder days" sheet: drag a day by its handle. Changes apply on Done; Cancel discards them.
// Without dragging: arrow keys on a focused handle, or the screen-reader-only Move up/down buttons.
// Re-keyed on every open by the editor, so it always starts from the current days.
function ReorderSheet({ open, days, onDone, onClose }) {
  const [order, setOrder] = useState(days);
  const ids = order.map(d => d.id);
  const dl = useDragReorder({ ids, onMove: (from, to) => setOrder(o => moveItem(o, from, to)), rowSelector: '.reorder-row' });

  return html`<${Sheet} open=${open} onClose=${onClose}>
    <div class="title">Reorder days</div>
    <div class="muted">Drag by the handle. Changes apply when you tap Done.</div>
    <div class="reorder-list ${dl.listCls}" ref=${dl.listRef}>
      ${order.map((d, i) => {
        const r = dl.row(i);
        const label = dayLabel(d);
        return html`<div class="reorder-row ${r.cls} ${d.isRest ? 'rest' : ''}" key=${d.id} data-id=${d.id} style=${r.style}>
          <span class="n">${r.n}</span>
          <span class="grow">${label}</span>
          <button class="sr-only mv-up" disabled=${i === 0} onClick=${() => dl.step(i, -1, '.mv-up')}>Move ${label} up</button>
          <button class="sr-only mv-down" disabled=${i === order.length - 1} onClick=${() => dl.step(i, 1, '.mv-down')}>Move ${label} down</button>
          <button class="handle" aria-label=${`Drag ${label} to reorder. Arrow keys move it.`} ...${dl.handle(i)}>${HANDLE_ICON}</button>
        </div>`;
      })}
    </div>
    <${Button} class="block" onClick=${() => onDone(order)}>Done<//>
    <${Button} kind="ghost" class="block" onClick=${onClose}>Cancel<//>
  <//>`;
}

const hasTraining = (days) => days.some(d => !d.isRest);

// "Days in order": add, reorder, and the day carousel. Shared by the template and program editors.
function DaysEditor({ days, setDays }) {
  const { exercisesById } = useData();
  const [focusId, setFocusId] = useState(null);
  const [reordering, setReordering] = useState(false);
  const [reorderKey, setReorderKey] = useState(0); // fresh sheet state on every open
  const addDay = (isRest) => {
    const d = newDay(isRest, days.filter(x => !x.isRest).length + 1);
    setDays([...days, d]);
    setFocusId(d.id);
  };
  return html`
    <div class="days-head">
      <h2>Days in order</h2>
      ${days.length > 1 && html`<button class="btn link" onClick=${() => { setReorderKey(k => k + 1); setReordering(true); }}>Reorder</button>`}
    </div>
    <div class="row day-add">
      <${Button} kind="ghost" class="grow" onClick=${() => addDay(false)}>+ Training day<//>
      <${Button} kind="ghost" class="grow" onClick=${() => addDay(true)}>+ Rest day<//>
    </div>
    <${DayCarousel} days=${days} setDays=${setDays} exercisesById=${exercisesById}
      focusId=${focusId} onFocused=${() => setFocusId(null)} />
    <${ReorderSheet} key=${reorderKey} open=${reordering} days=${days} onClose=${() => setReordering(false)}
      onDone=${order => {
        if (order.some((d, i) => d.id !== days[i].id)) setDays(order);
        setReordering(false);
      }} />`;
}

// Today's "Edit this program": the running program's days, from the next workout until it ends.
// The template stays as it is unless "Also update the template" is ticked.
export function ProgramEditor({ program, onDone }) {
  const { actions, templates } = useData();
  const template = templates.find(t => t.id === program.templateId);
  const [days, setDaysState] = useState(() => structuredClone(program.days));
  const [toTemplate, setToTemplate] = useState(false);
  const [saved, setSaved] = useState(true);
  const setDays = (d) => { setDaysState(d); setSaved(false); };
  const backRef = useRef(null);
  useEdgeSwipeBack(backRef, onDone);
  const save = async () => {
    const next = editProgramDays(program, days, new Date().toISOString());
    if (next.status === 'finished' && !confirm(`No days are left in this cycle, so this ends "${program.name}". Save anyway?`)) return;
    if (next.status !== 'finished' && next.position.cycle !== program.position.cycle
      && !confirm(`No days are left in cycle ${program.position.cycle}, so the program moves on to cycle ${next.position.cycle}. Save anyway?`)) return;
    await actions.saveProgram(next);
    if (toTemplate && template) await actions.saveTemplate({ ...template, days: structuredClone(days) });
    onDone();
  };
  return html`<div class="screen" ref=${backRef}>
    <${Header} title="Edit program">
      <button class="btn link" onClick=${onDone}>‹ Today</button>
    <//>
    <p class="program-banner">Changes here apply from your next workout until <b>${program.name}</b> ends.${' '}
      ${template && !toTemplate ? 'The template stays as it is. ' : ''}${template && toTemplate ? 'The template gets them too. ' : ''}Workouts you've logged don't change.</p>
    <${DaysEditor} days=${days} setDays=${setDays} />
    ${template && html`<label class="row setting-row">
      <span class="grow">Also update the template</span>
      <input type="checkbox" checked=${toTemplate} onChange=${e => { setToTemplate(e.currentTarget.checked); setSaved(false); }} />
    </label>`}
    <${Button} class="block" disabled=${saved || !hasTraining(days)} onClick=${save}>Save program<//>
    ${!hasTraining(days) && html`<p class="muted">A program needs at least one training day.</p>`}
  </div>`;
}

function TemplateEditor({ template, onDone, onStartProgram }) {
  const { actions, activeProgram } = useData();
  const [draft, setDraft] = useState(() => structuredClone(template ?? newTemplate()));
  const [saved, setSaved] = useState(!!template);
  const set = (patch) => { setDraft(d => ({ ...d, ...patch })); setSaved(false); };
  const setDays = (days) => set({ days });
  const valid = draft.name.trim() && hasTraining(draft.days);

  const save = async () => {
    const t = { ...draft, name: draft.name.trim() };
    await actions.saveTemplate(t);
    setDraft(t);
    setSaved(true);
    return t;
  };
  const remove = async () => {
    if (!confirm(`Delete template "${draft.name}"? Programs already started from it are kept.`)) return;
    await actions.deleteTemplate(draft.id);
    onDone();
  };

  return html`<div class="screen">
    <${Header} title=${template ? 'Edit template' : 'New template'}>
      <button class="btn link" onClick=${onDone}>‹ Templates</button>
    <//>
    <label class="field"><span>Name</span>
      <input class="text" value=${draft.name} placeholder="e.g. Upper/Lower" onInput=${e => set({ name: e.currentTarget.value })} />
    </label>
    <div class="row setting-row">
      <span class="grow">Cycles</span>
      <${Stepper} label="Cycles" value=${draft.cycleCount} min=${MIN_CYCLES} max=${MAX_CYCLES} onChange=${v => set({ cycleCount: v })} />
    </div>
    <label class="row setting-row">
      <span class="grow">Deload</span>
      <input type="checkbox" checked=${draft.deload !== false} onChange=${e => set({ deload: e.currentTarget.checked })} />
    </label>
    <${DaysEditor} days=${draft.days} setDays=${setDays} />
    <${Button} class="block" disabled=${!valid || saved} onClick=${save}>${saved ? 'Saved' : 'Save template'}<//>
    <${Button} kind="ghost" class="block" disabled=${!valid || !!activeProgram}
      onClick=${async () => onStartProgram(await save())}>Start program<//>
    ${activeProgram && html`<p class="muted">Finish or end your current program first.</p>`}
    ${template && html`<${Button} kind="danger" class="block" onClick=${remove}>Delete template<//>`}
  </div>`;
}

// openTemplateId: open straight into that template's editor (used by Today's "Edit template").
// The tab has three halves (HALVES): programs (templates), saved days and exercises, switched by the underlined control at the top.
export function TemplatesScreen({ onStartProgram, openTemplateId }) {
  const { templates } = useData();
  // view: 'list' | 'new' | { edit: templateId } | { day: savedDayId | 'new' }
  const [view, setView] = useState(openTemplateId ? { edit: openTemplateId } : 'list');
  const [half, setHalf] = useState('templates'); // 'templates' | 'days' | 'exercises'
  // Kept here (not in the list) so the search survives opening a template and coming back.
  const [exSearch, setExSearch] = useState({ q: '', showArchived: false });

  // Opening a template or a saved day slides its editor in; back slides the list back (ScreenSwap).
  const editing = view === 'new' || view.edit;
  const dayOpen = view?.day;
  let body;
  if (editing) {
    const t = view.edit ? templates.find(x => x.id === view.edit) : null;
    body = html`<${TemplateEditor} key=${view.edit ?? 'new'} template=${t} onDone=${() => setView('list')} onStartProgram=${onStartProgram} />`;
  } else if (dayOpen) {
    body = html`<${SavedDayEditor} key=${view.day} dayId=${view.day} onDone=${() => setView('list')} />`;
  } else body = html`<div class="screen">
    <h1 class="title-switch three" style=${`--i:${HALVES.findIndex(([k]) => k === half)}`}>
      ${HALVES.map(([k, label]) => html`<button
        aria-pressed=${half === k} class=${half === k ? 'on' : ''} onClick=${() => setHalf(k)}>${label}</button>`)}
    </h1>
    ${half === 'exercises' ? html`<${ExerciseLibrary} search=${exSearch} onSearch=${setExSearch} />`
      : half === 'days' ? html`<${DaysLibrary} onOpen=${id => setView({ day: id })} />`
      : html`
      ${templates.length === 0 && html`<p class="muted">No templates yet. A template is your list of days, repeated for 6–12 cycles.</p>`}
      ${templates.length > 0 && html`<div class="card">
        ${templates.map(t => html`<div class="list-row tap" onClick=${() => setView({ edit: t.id })}>
          <div class="grow"><div>${t.name}</div>
            <div class="muted">${t.cycleCount} cycles${t.deload === false ? ' · no deload' : ''} · ${t.days.map(d => d.name).join(' · ')}</div></div>
          <span class="muted">›</span>
        </div>`)}
      </div>`}
      <${Button} class="block" onClick=${() => setView('new')}>+ New template<//>`}
  </div>`;
  const k = editing ? `edit:${view.edit ?? 'new'}` : dayOpen ? `day:${view.day}` : 'list';
  return html`<${ScreenSwap} k=${k} depth=${editing || dayOpen ? 1 : 0}>${body}<//>`;
}
