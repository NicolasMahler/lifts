// Saved days (the "Days" half of the Templates tab): a library of reusable days, and the exercise
// list editor shared with template days. Rules in core/days.js.
import { html, useState, useMemo } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { uid } from '../core/ids.js';
import { displayName } from '../core/equipment.js';
import { templatesUsing } from '../core/days.js';
import { Button, Header, Stepper, ExName } from './components.js';
import { ExercisePicker } from './exercises.js';
import { moveItem } from './reorder.js';
import { useDragReorder } from './dragList.js';

export const HANDLE_ICON = html`<svg aria-hidden="true" width="20" height="14" viewBox="0 0 20 14"><path d="M2 2h16M2 7h16M2 12h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

// A day's exercises: drag ☰ to reorder (or arrow keys / screen-reader Move up/down), sets to start,
// ✕ to remove. `tagged`: exercise ids to mark "Added here" (a template day vs its saved day).
export function ExerciseList({ exercises, exercisesById, onChange, tagged }) {
  // Row ids: the exercise id, made unique if a day somehow lists one twice (old backups).
  const seen = {};
  const ids = exercises.map(x => { seen[x.exerciseId] = (seen[x.exerciseId] ?? 0) + 1; return seen[x.exerciseId] > 1 ? `${x.exerciseId}#${seen[x.exerciseId]}` : x.exerciseId; });
  const dl = useDragReorder({ ids, rowSelector: '.ex-drag-row', onMove: (from, to) => onChange(moveItem(exercises, from, to)) });
  return html`<div class="ex-drag-list ${dl.listCls}" ref=${dl.listRef}>
    ${exercises.map((x, i) => {
      const r = dl.row(i);
      const name = exercisesById[x.exerciseId] ? displayName(exercisesById[x.exerciseId], exercisesById) : 'Unknown exercise';
      const added = tagged?.has(x.exerciseId);
      return html`<div class="list-row ex-drag-row ${r.cls}" key=${ids[i]} data-id=${ids[i]} style=${r.style}>
        <div class="grow"><${ExName} ex=${exercisesById[x.exerciseId]} all=${exercisesById} />
          <div class="muted">${added && html`<span class="acc">Added here · </span>`}${x.defaultSets} sets to start</div></div>
        <${Stepper} label="Default sets" value=${x.defaultSets} min=${1} max=${10}
          onChange=${v => onChange(exercises.map((y, k) => (k === i ? { ...y, defaultSets: v } : y)))} />
        <button class="del" onClick=${() => onChange(exercises.filter((_, k) => k !== i))} aria-label=${`Remove ${name}`}>✕</button>
        <button class="sr-only mv-up" disabled=${i === 0} onClick=${() => dl.step(i, -1, '.mv-up')}>Move ${name} up</button>
        <button class="sr-only mv-down" disabled=${i === exercises.length - 1} onClick=${() => dl.step(i, 1, '.mv-down')}>Move ${name} down</button>
        <button class="handle" aria-label=${`Drag ${name} to reorder. Arrow keys move it.`} ...${dl.handle(i)}>${HANDLE_ICON}</button>
      </div>`;
    })}
  </div>`;
}

const exerciseLine = (day, exercisesById) => day.exercises
  .map(x => (exercisesById[x.exerciseId] ? displayName(exercisesById[x.exerciseId], exercisesById) : 'Unknown')).join(' · ');

// The list of saved days. onOpen(id | 'new').
export function DaysLibrary({ onOpen }) {
  const { days, templates, exercisesById } = useData();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return days
      .filter(d => !k || d.name.toLowerCase().includes(k) || exerciseLine(d, exercisesById).toLowerCase().includes(k))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [days, q, exercisesById]);
  const used = (id) => { const n = templatesUsing(templates, id); return n === 0 ? 'Not used yet' : `In ${n} template${n === 1 ? '' : 's'}`; };
  return html`<div>
    <input class="text" aria-label="Search days" placeholder="Search days or exercises" value=${q} onInput=${e => setQ(e.currentTarget.value)} />
    <${Button} class="block" onClick=${() => onOpen('new')}>+ New day<//>
    <div class="card" style="margin-top:8px">
      ${list.map(d => html`<div class="list-row tap" onClick=${() => onOpen(d.id)}>
        <div class="grow"><div>${d.name || 'Untitled'}</div>
          <div class="muted">${exerciseLine(d, exercisesById) || 'No exercises yet'}</div>
          <div class="label-sm" style="margin-top:2px">${used(d.id)}</div></div>
        <span class="muted">›</span>
      </div>`)}
      ${list.length === 0 && html`<p class="muted">${q.trim() ? `No days match “${q.trim()}”.` : 'No saved days yet. Make one here, or use “Save as day” on a day in a template.'}</p>`}
    </div>
  </div>`;
}

// Edit one saved day (or a new one). Templates keep their own copies: saving here doesn't change
// them; a template day made from this one then shows "changed" and can take the update.
export function SavedDayEditor({ dayId, onDone }) {
  const { days, templates, exercisesById, actions } = useData();
  const [draft, setDraft] = useState(() => structuredClone(days.find(d => d.id === dayId) ?? { id: uid(), name: '', exercises: [] }));
  const existing = days.find(d => d.id === draft.id); // a new day counts as existing once saved
  const [saved, setSaved] = useState(!!existing);
  const [picking, setPicking] = useState(false);
  const set = (patch) => { setDraft(d => ({ ...d, ...patch })); setSaved(false); };
  const n = existing ? templatesUsing(templates, existing.id) : 0;
  const save = async () => { await actions.saveDay({ ...draft, name: draft.name.trim() }); setSaved(true); };
  const remove = async () => {
    if (!confirm(`Delete saved day "${draft.name || 'Untitled'}"?${n ? ' Templates that used it keep their own copy.' : ''}`)) return;
    await actions.deleteDay(draft.id);
    onDone();
  };
  return html`<div class="screen">
    <${Header} title=${existing ? 'Edit day' : 'New day'}>
      <button class="btn link" onClick=${onDone}>‹ Days</button>
    <//>
    <label class="field"><span>Name</span>
      <input class="text" value=${draft.name} placeholder="e.g. Push A" onInput=${e => set({ name: e.currentTarget.value })} />
    </label>
    ${draft.exercises.length === 0 && html`<div class="muted" style="padding:6px 0 12px">No exercises yet.</div>`}
    <${ExerciseList} exercises=${draft.exercises} exercisesById=${exercisesById} onChange=${exs => set({ exercises: exs })} />
    <button class="btn link" onClick=${() => setPicking(true)}>+ Exercise</button>
    ${n > 0 && html`<p class="muted">Used in ${n} template${n === 1 ? '' : 's'}. They keep their own copy; after saving, each one can take this update from its day.</p>`}
    <${Button} class="block" disabled=${!draft.name.trim() || saved} onClick=${save}>${saved ? 'Saved' : 'Save day'}<//>
    ${existing && html`<${Button} kind="danger" class="block" onClick=${remove}>Delete day<//>`}
    <${ExercisePicker} open=${picking} onClose=${() => setPicking(false)} exclude=${draft.exercises.map(x => x.exerciseId)}
      onPick=${ex => { set({ exercises: [...draft.exercises, { exerciseId: ex.id, defaultSets: 3 }] }); setPicking(false); }} />
  </div>`;
}
