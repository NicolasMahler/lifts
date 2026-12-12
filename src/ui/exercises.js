// Exercise library, editor and picker. Spec §13 + equipment/attachments design.
import { html, useState, useMemo } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { MUSCLES } from '../core/seed.js';
import { uid } from '../core/ids.js';
import { EQUIPMENT, ATTACHMENTS, normalizeExercise, displayName, isDuplicate, copyExercise } from '../core/equipment.js';
import { Sheet, Button, Dropdown, ExName } from './components.js';

const byDisplayName = (all) => (a, b) => displayName(a, all).localeCompare(displayName(b, all));
const searchText = (e) => {
  const n = normalizeExercise(e);
  return `${n.name} ${n.primaryMuscle} ${n.equipment} ${n.attachment ?? ''}`.toLowerCase();
};
// Search ignores surrounding spaces (phone keyboards add one after autocorrect).
const matches = (e, q) => !q.trim() || searchText(e).includes(q.trim().toLowerCase());
const subtitle = (e) => {
  const n = normalizeExercise(e);
  return `${n.primaryMuscle} · ${n.equipment}`;
};

// exercise: record to edit (or an already-copied record when isCopy); omitted for a brand-new one.
export function ExerciseEditor({ exercise, isCopy = false, onDone }) {
  const { actions, exercises } = useData();
  const [draft, setDraft] = useState(() => normalizeExercise(exercise ?? {
    id: uid(), name: '', primaryMuscle: MUSCLES[0], secondaryMuscles: [], equipment: 'Other', archived: false,
  }));
  const set = (patch) => setDraft(d => normalizeExercise({ ...d, ...patch }));
  const toggleSecondary = (m) => set({
    secondaryMuscles: draft.secondaryMuscles.includes(m) ? draft.secondaryMuscles.filter(x => x !== m) : [...draft.secondaryMuscles, m],
  });
  // Only block when this would create a twin: a new record or copy, or a change to name/equipment/attachment.
  const orig = exercise && !isCopy ? normalizeExercise(exercise) : null;
  const identityChanged = !orig || orig.name.trim().toLowerCase() !== draft.name.trim().toLowerCase()
    || orig.equipment !== draft.equipment || orig.attachment !== draft.attachment;
  const duplicate = identityChanged && isDuplicate({ ...draft, name: draft.name.trim() }, exercises);
  const restoreBlocked = draft.archived && isDuplicate({ ...draft, name: draft.name.trim(), archived: false }, exercises);
  const save = async (patch = {}) => {
    const next = normalizeExercise({ ...draft, ...patch, name: draft.name.trim() });
    await actions.saveExercise(next);
    onDone(next);
  };
  const editingExisting = exercise && !isCopy;

  return html`<div>
    <div class="title">${isCopy ? 'Copy exercise' : editingExisting ? 'Edit exercise' : 'New exercise'}</div>
    ${isCopy && html`<div class="muted">Saved as a new exercise with its own history. Change the attachment or anything else.</div>`}
    <label class="field" style="margin-top:10px"><span>Name</span>
      <input class="text" value=${draft.name} onInput=${e => set({ name: e.currentTarget.value })} placeholder="e.g. Landmine Press" />
    </label>
    <div class="row field">
      <div class="grow"><span class="label-sm" style="display:block;margin-bottom:2px">Equipment</span>
        <${Dropdown} label="Equipment" value=${draft.equipment} options=${EQUIPMENT} onChange=${v => set({ equipment: v })} />
      </div>
      ${draft.equipment === 'Cable' && html`<div class="grow"><span class="label-sm" style="display:block;margin-bottom:2px">Attachment</span>
        <${Dropdown} label="Attachment" value=${draft.attachment} options=${ATTACHMENTS} onChange=${v => set({ attachment: v })} />
      </div>`}
    </div>
    ${draft.equipment === 'Bodyweight' && html`<div class="muted">Weight you log = added lb on top of your bodyweight.</div>`}
    ${draft.equipment === 'Dumbbell' && html`<label class="row setting-row">
      <span class="grow">Counts both sides</span>
      <input type="checkbox" checked=${draft.bothSides !== false} onChange=${e => set({ bothSides: e.currentTarget.checked })} />
    </label>
    <div class="muted" style="margin-bottom:8px">${draft.bothSides !== false
      ? 'Log the weight of one dumbbell; volume counts it twice (two dumbbells, or each arm in turn with reps per side).'
      : 'Volume counts the weight once — for one dumbbell held in both hands, like a goblet squat.'}</div>`}
    <div class="field" style="margin-top:10px"><span class="label-sm" style="display:block;margin-bottom:2px">Primary muscle (100% credit)</span>
      <${Dropdown} label="Primary muscle" value=${draft.primaryMuscle} options=${MUSCLES} onChange=${v => set({
        primaryMuscle: v,
        secondaryMuscles: draft.secondaryMuscles.filter(m => m !== v),
      })} />
    </div>
    <div class="field"><span class="muted">Secondary muscles (50% credit)</span>
      <div>${MUSCLES.filter(m => m !== draft.primaryMuscle).map(m => html`
        <button class="chip ${draft.secondaryMuscles.includes(m) ? 'on' : ''}" onClick=${() => toggleSecondary(m)}>${m}</button>`)}
      </div>
    </div>
    ${duplicate && html`<div class="warn">Already exists — change the name, equipment or attachment.</div>`}
    <${Button} class="block" disabled=${!draft.name.trim() || duplicate} onClick=${() => save()}>Save<//>
    ${editingExisting && html`<${Button} kind="danger" class="block" disabled=${restoreBlocked} onClick=${() => save({ archived: !draft.archived })}>
      ${draft.archived ? 'Restore exercise' : 'Archive exercise'}<//>`}
    ${restoreBlocked && html`<div class="muted">An active exercise with the same name, equipment and attachment exists, so this one can't be restored.</div>`}
    <${Button} kind="ghost" class="block" onClick=${() => onDone(null)}>Cancel<//>
  </div>`;
}

const CopyButton = ({ onClick }) =>
  html`<button class="copy-btn" aria-label="Copy exercise" title="Copy exercise" onClick=${e => { e.stopPropagation(); onClick(); }}>⧉</button>`;

// Searchable sheet. `exclude` ids (already in that day/workout) can't be picked again,
// but stay listed so they can be copied — e.g. "pushdown, now with rope".
export function ExercisePicker({ open, onPick, onClose, exclude = [], title = 'Add exercise' }) {
  const { exercises } = useData();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // null = list, { record, isCopy }
  const excludeKey = exclude.join('|');
  const list = useMemo(() => exercises
    .filter(e => !e.archived)
    .filter(e => matches(e, q))
    .sort(byDisplayName(exercises)), [exercises, q, excludeKey]);
  const close = () => { setQ(''); setEditing(null); onClose(); };

  // Fixed-height sheet: title and search stay put at the top while the list below filters,
  // so typing never shrinks the sheet down behind the keyboard.
  return html`<${Sheet} open=${open} onClose=${close} class="tall">
    ${editing
      ? html`<div class="sheet-scroll">
          <${ExerciseEditor} key=${editing.record?.id ?? 'new'} exercise=${editing.record} isCopy=${editing.isCopy}
            onDone=${(ex) => { setEditing(null); if (ex) { setQ(''); onPick(ex); } }} />
        </div>`
      : html`<div class="title">${title}</div>
          <input class="text" style="margin:10px 0" placeholder="Search name, muscle, equipment, attachment" value=${q} onInput=${e => setQ(e.currentTarget.value)} />
          <div class="sheet-scroll">
            <button class="opt" onClick=${() => setEditing({ record: undefined, isCopy: false })}><b>+ New exercise</b></button>
            ${list.map(e => html`<div class="opt-row">
              <button class="opt" disabled=${exclude.includes(e.id)} onClick=${() => { setQ(''); onPick(e); }}>
                <b><${ExName} ex=${e} all=${exercises} /></b><span class="muted">${subtitle(e)}${exclude.includes(e.id) ? ' · already added' : ''}</span>
              </button>
              <${CopyButton} onClick=${() => setEditing({ record: copyExercise(e), isCopy: true })} />
            </div>`)}
            ${q.trim() && list.length === 0 && html`<p class="muted">No exercises match “${q.trim()}”. Use + New exercise to add it.</p>`}
          </div>
          <${Button} kind="ghost" class="block" onClick=${close}>Cancel<//>`}
  <//>`;
}

// The Exercises half of the Templates tab: search, browse, tap to edit, ⧉ to copy.
// search: { q, showArchived }, held by the parent so it survives leaving the tab half.
export function ExerciseLibrary({ search, onSearch }) {
  const { exercises } = useData();
  const [editing, setEditing] = useState(undefined); // undefined = list, { record, isCopy }
  const { q, showArchived } = search;
  const setQ = (v) => onSearch({ ...search, q: v });
  const setShowArchived = (v) => onSearch({ ...search, showArchived: v });
  const list = useMemo(() => exercises
    .filter(e => showArchived || !e.archived)
    .filter(e => matches(e, q))
    .sort(byDisplayName(exercises)), [exercises, showArchived, q]);
  const hiddenArchived = !showArchived && exercises.some(e => e.archived);

  return html`<div>
    <input class="text" aria-label="Search exercises" placeholder="Search name, muscle, equipment, attachment"
      value=${q} onInput=${e => setQ(e.currentTarget.value)} />
    <${Button} class="block" onClick=${() => setEditing({ record: undefined, isCopy: false })}>+ New exercise<//>
    <label class="row" style="margin:12px 0"><input type="checkbox" checked=${showArchived} onChange=${e => setShowArchived(e.currentTarget.checked)} /> <span class="muted">Show archived</span></label>
    <div class="card">
      ${list.map(e => html`<div class="list-row tap" onClick=${() => setEditing({ record: e, isCopy: false })}>
        <div class="grow"><div><${ExName} ex=${e} all=${exercises} />${e.archived ? html`<span class="pill">archived</span>` : ''}</div>
          <div class="muted">${subtitle(e)}${e.secondaryMuscles.length ? ` · ${e.secondaryMuscles.join(', ')}` : ''}</div></div>
        <${CopyButton} onClick=${() => setEditing({ record: copyExercise(e), isCopy: true })} />
      </div>`)}
      ${list.length === 0 && html`<p class="muted">${q.trim() ? `No exercises match “${q.trim()}”.` : 'No exercises.'}${hiddenArchived ? ' Archived ones are hidden — tick Show archived.' : ''}</p>`}
    </div>
    <${Sheet} open=${editing !== undefined} onClose=${() => setEditing(undefined)}>
      ${editing !== undefined && html`<${ExerciseEditor} key=${editing.record?.id ?? 'new'} exercise=${editing.record}
        isCopy=${editing.isCopy} onDone=${() => setEditing(undefined)} />`}
    <//>
  </div>`;
}
