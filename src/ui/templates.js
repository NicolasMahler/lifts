// Template list and editor. Spec §7, §13.
import { html, useState } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { uid } from '../core/ids.js';
import { Button, Header, Stepper, Card } from './components.js';
import { displayName } from '../core/equipment.js';
import { ExercisePicker, ExerciseLibrary } from './exercises.js';

const MIN_CYCLES = 6, MAX_CYCLES = 12;

const newTemplate = () => ({ id: uid(), name: '', cycleCount: 8, days: [] });
const newDay = (isRest, n) => ({ id: uid(), name: isRest ? 'Rest' : `Day ${n}`, isRest, exercises: [] });
const move = (list, i, d) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = list.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

function DayEditor({ day, onChange, onMove, onDelete, exercisesById, first, last }) {
  const [picking, setPicking] = useState(false);
  const setEx = (exercises) => onChange({ ...day, exercises });
  return html`<${Card}>
    <div class="row">
      <input class="text grow" value=${day.name} onInput=${e => onChange({ ...day, name: e.currentTarget.value })} aria-label="Day name" />
      <button class="btn ghost sm" disabled=${first} onClick=${() => onMove(-1)} aria-label="Move day up">↑</button>
      <button class="btn ghost sm" disabled=${last} onClick=${() => onMove(1)} aria-label="Move day down">↓</button>
    </div>
    ${day.isRest
      ? html`<div class="muted" style="margin-top:8px">Rest day</div>`
      : html`<div style="margin-top:6px">
          ${day.exercises.map((x, i) => html`<div class="list-row">
            <div class="grow">${(exercisesById[x.exerciseId] ? displayName(exercisesById[x.exerciseId]) : 'Unknown exercise')}
              <div class="muted">${x.defaultSets} sets to start</div></div>
            <${Stepper} label="Default sets" value=${x.defaultSets} min=${1} max=${10}
              onChange=${v => setEx(day.exercises.map((y, k) => (k === i ? { ...y, defaultSets: v } : y)))} />
            <button class="btn ghost sm" disabled=${i === 0} onClick=${() => setEx(move(day.exercises, i, -1))} aria-label="Move exercise up">↑</button>
            <button class="del" onClick=${() => setEx(day.exercises.filter((_, k) => k !== i))} aria-label="Remove exercise">✕</button>
          </div>`)}
          <button class="btn link" onClick=${() => setPicking(true)}>+ Exercise</button>
        </div>`}
    <button class="btn link" style="color:var(--danger)" onClick=${onDelete}>Delete day</button>
    <${ExercisePicker} open=${picking} onClose=${() => setPicking(false)}
      exclude=${day.exercises.map(x => x.exerciseId)}
      onPick=${ex => { setEx([...day.exercises, { exerciseId: ex.id, defaultSets: 3 }]); setPicking(false); }} />
  <//>`;
}

function TemplateEditor({ template, onDone, onStartProgram }) {
  const { actions, exercisesById, activeProgram } = useData();
  const [draft, setDraft] = useState(() => structuredClone(template ?? newTemplate()));
  const [saved, setSaved] = useState(!!template);
  const set = (patch) => { setDraft(d => ({ ...d, ...patch })); setSaved(false); };
  const setDays = (days) => set({ days });
  const trainingCount = draft.days.filter(d => !d.isRest).length;
  const valid = draft.name.trim() && trainingCount > 0;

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
    <div class="row field">
      <span class="grow">Cycles <span class="muted">(last one is the deload)</span></span>
      <${Stepper} label="Cycles" value=${draft.cycleCount} min=${MIN_CYCLES} max=${MAX_CYCLES} onChange=${v => set({ cycleCount: v })} />
    </div>
    <h2>Days in order</h2>
    ${draft.days.map((d, i) => html`<${DayEditor} key=${d.id} day=${d} exercisesById=${exercisesById}
      first=${i === 0} last=${i === draft.days.length - 1}
      onChange=${nd => setDays(draft.days.map(x => (x.id === nd.id ? nd : x)))}
      onMove=${dir => setDays(move(draft.days, i, dir))}
      onDelete=${() => setDays(draft.days.filter(x => x.id !== d.id))} />`)}
    <div class="row">
      <${Button} kind="ghost" class="grow" onClick=${() => setDays([...draft.days, newDay(false, trainingCount + 1)])}>+ Training day<//>
      <${Button} kind="ghost" class="grow" onClick=${() => setDays([...draft.days, newDay(true)])}>+ Rest day<//>
    </div>
    <${Button} class="block" disabled=${!valid || saved} onClick=${save}>${saved ? 'Saved' : 'Save template'}<//>
    <${Button} kind="ghost" class="block" disabled=${!valid || !!activeProgram}
      onClick=${async () => onStartProgram(await save())}>Start program<//>
    ${activeProgram && html`<p class="muted">Finish or end your current program first.</p>`}
    ${template && html`<${Button} kind="danger" class="block" onClick=${remove}>Delete template<//>`}
  </div>`;
}

// openTemplateId: open straight into that template's editor (used by Today's "Edit template").
export function TemplatesScreen({ onStartProgram, openTemplateId }) {
  const { templates } = useData();
  const [view, setView] = useState(openTemplateId ? { edit: openTemplateId } : 'list');

  if (view === 'library') return html`<${ExerciseLibrary} onBack=${() => setView('list')} />`;
  if (view === 'new' || view.edit) {
    const t = view.edit ? templates.find(x => x.id === view.edit) : null;
    return html`<${TemplateEditor} key=${view.edit ?? 'new'} template=${t} onDone=${() => setView('list')} onStartProgram=${onStartProgram} />`;
  }

  return html`<div class="screen">
    <${Header} title="Templates" />
    ${templates.length === 0 && html`<p class="muted">No templates yet. A template is your list of days, repeated for 6–12 cycles.</p>`}
    ${templates.length > 0 && html`<div class="card">
      ${templates.map(t => html`<div class="list-row tap" onClick=${() => setView({ edit: t.id })}>
        <div class="grow"><div>${t.name}</div>
          <div class="muted">${t.cycleCount} cycles · ${t.days.map(d => d.name).join(' · ')}</div></div>
        <span class="muted">›</span>
      </div>`)}
    </div>`}
    <${Button} class="block" onClick=${() => setView('new')}>+ New template<//>
    <${Button} kind="ghost" class="block" onClick=${() => setView('library')}>Exercise library<//>
  </div>`;
}
