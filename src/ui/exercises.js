// Exercise library, editor and picker. Spec §13.
import { html, useState, useMemo } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { MUSCLES } from '../core/seed.js';
import { uid } from '../core/ids.js';
import { Sheet, Button, Header } from './components.js';

const byName = (a, b) => a.name.localeCompare(b.name);

export function ExerciseEditor({ exercise, onDone }) {
  const { actions } = useData();
  const [draft, setDraft] = useState(() => exercise ?? {
    id: uid(), name: '', primaryMuscle: MUSCLES[0], secondaryMuscles: [], isBodyweight: false, archived: false,
  });
  const set = (patch) => setDraft(d => ({ ...d, ...patch }));
  const toggleSecondary = (m) => set({
    secondaryMuscles: draft.secondaryMuscles.includes(m) ? draft.secondaryMuscles.filter(x => x !== m) : [...draft.secondaryMuscles, m],
  });
  const save = async (patch = {}) => {
    const next = { ...draft, ...patch, name: draft.name.trim() };
    await actions.saveExercise(next);
    onDone(next);
  };

  return html`<div>
    <div class="title">${exercise ? 'Edit exercise' : 'New exercise'}</div>
    <label class="field"><span>Name</span>
      <input class="text" value=${draft.name} onInput=${e => set({ name: e.currentTarget.value })} placeholder="e.g. Landmine Press" />
    </label>
    <label class="field"><span>Primary muscle (100% credit)</span>
      <select value=${draft.primaryMuscle} onChange=${e => set({
        primaryMuscle: e.currentTarget.value,
        secondaryMuscles: draft.secondaryMuscles.filter(m => m !== e.currentTarget.value),
      })}>
        ${MUSCLES.map(m => html`<option value=${m}>${m}</option>`)}
      </select>
    </label>
    <div class="field"><span class="muted">Secondary muscles (50% credit)</span>
      <div>${MUSCLES.filter(m => m !== draft.primaryMuscle).map(m => html`
        <button class="chip ${draft.secondaryMuscles.includes(m) ? 'on' : ''}" onClick=${() => toggleSecondary(m)}>${m}</button>`)}
      </div>
    </div>
    <label class="row field" style="margin-top:12px">
      <input type="checkbox" checked=${draft.isBodyweight} onChange=${e => set({ isBodyweight: e.currentTarget.checked })} />
      <span class="grow">Bodyweight exercise <span class="muted">(weight = added lb)</span></span>
    </label>
    <${Button} class="block" disabled=${!draft.name.trim()} onClick=${() => save()}>Save<//>
    ${exercise && html`<${Button} kind="danger" class="block" onClick=${() => save({ archived: !draft.archived })}>
      ${draft.archived ? 'Restore exercise' : 'Archive exercise'}<//>`}
    <${Button} kind="ghost" class="block" onClick=${() => onDone(null)}>Cancel<//>
  </div>`;
}

// Searchable sheet. `exclude` hides ids already used (e.g. already in that day).
export function ExercisePicker({ open, onPick, onClose, exclude = [] }) {
  const { exercises } = useData();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const list = useMemo(() => exercises
    .filter(e => !e.archived && !exclude.includes(e.id))
    .filter(e => !q || `${e.name} ${e.primaryMuscle}`.toLowerCase().includes(q.toLowerCase()))
    .sort(byName), [exercises, q, exclude]);
  const close = () => { setQ(''); setCreating(false); onClose(); };

  return html`<${Sheet} open=${open} onClose=${close}>
    ${creating
      ? html`<${ExerciseEditor} onDone=${(ex) => { setCreating(false); if (ex) { setQ(''); onPick(ex); } }} />`
      : html`<div>
          <div class="title">Add exercise</div>
          <input class="text" style="margin:10px 0" placeholder="Search" value=${q} onInput=${e => setQ(e.currentTarget.value)} />
          <button class="opt" onClick=${() => setCreating(true)}><b>+ New exercise</b></button>
          ${list.map(e => html`<button class="opt" onClick=${() => { setQ(''); onPick(e); }}>
            <b>${e.name}</b><span class="muted">${e.primaryMuscle}${e.isBodyweight ? ' · bodyweight' : ''}</span>
          </button>`)}
          <${Button} kind="ghost" class="block" onClick=${close}>Cancel<//>
        </div>`}
  <//>`;
}

export function ExerciseLibrary({ onBack }) {
  const { exercises } = useData();
  const [editing, setEditing] = useState(undefined); // undefined = list, null = new, object = edit
  const [showArchived, setShowArchived] = useState(false);
  const list = exercises.filter(e => showArchived || !e.archived).sort(byName);

  return html`<div class="screen">
    <${Header} title="Exercises">
      <button class="btn link" onClick=${onBack}>‹ Templates</button>
    <//>
    <${Button} class="block" onClick=${() => setEditing(null)}>+ New exercise<//>
    <label class="row" style="margin:12px 4px"><input type="checkbox" checked=${showArchived} onChange=${e => setShowArchived(e.currentTarget.checked)} /> <span class="muted">Show archived</span></label>
    <div class="card">
      ${list.map(e => html`<div class="list-row tap" onClick=${() => setEditing(e)}>
        <div class="grow"><div>${e.name}${e.archived ? html`<span class="pill">archived</span>` : ''}</div>
          <div class="muted">${e.primaryMuscle}${e.secondaryMuscles.length ? ` · ${e.secondaryMuscles.join(', ')}` : ''}</div></div>
        <span class="muted">›</span>
      </div>`)}
    </div>
    <${Sheet} open=${editing !== undefined} onClose=${() => setEditing(undefined)}>
      ${editing !== undefined && html`<${ExerciseEditor} key=${editing?.id ?? 'new'} exercise=${editing} onDone=${() => setEditing(undefined)} />`}
    <//>
  </div>`;
}
