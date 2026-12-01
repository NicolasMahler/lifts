// Settings, export and import. Spec §14.
import { html, useState } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { buildExport, parseImport } from '../core/backup.js';
import { THEMES, themeById } from '../core/themes.js';
import { Card, Button, Header } from './components.js';
import { DEFAULT_BAR } from '../core/plates.js';

const FRACTIONS = [{ label: '½', value: 1 / 2 }, { label: '⅔', value: 2 / 3 }, { label: '¾', value: 3 / 4 }];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Saves while typing whenever the value is already in range (iOS may unmount the field
// without a blur when you tap a tab), and clamps/saves whatever is left on blur.
function CommitNumber({ value, label, step, placeholder, allowEmpty, min = -Infinity, max = Infinity, onCommit }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? (value ?? '');
  return html`<input class="num" type="number" inputmode="decimal" step=${step ?? 1} aria-label=${label}
    placeholder=${placeholder ?? ''} value=${shown}
    onInput=${e => {
      const raw = e.currentTarget.value;
      setDraft(raw);
      const v = Number(raw);
      if (raw !== '' && Number.isFinite(v) && v >= min && v <= max) onCommit(v);
    }}
    onBlur=${() => {
      if (draft === null) return;
      const v = draft === '' ? null : Number(draft);
      setDraft(null);
      if (v === null ? allowEmpty : Number.isFinite(v)) onCommit(v);
    }} />`;
}

async function shareOrDownload(text, filename) {
  const file = new File([text], filename, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false; // user closed the share sheet
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

export function SettingsScreen() {
  const { exercises, templates, programs, sessions, settings, actions } = useData();
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const save = (patch) => actions.saveSettings({ ...settings, ...patch });
  const current = themeById(settings.theme);

  const doExport = async () => {
    setErr(null); setMsg(null);
    const now = new Date().toISOString();
    // The file records its own export time, so restoring it doesn't bring back the backup reminder.
    const text = JSON.stringify(buildExport({ exercises, templates, programs, sessions, settings: { ...settings, lastBackupAt: now } }, now), null, 1);
    if (await shareOrDownload(text, `strength-tracker-${now.slice(0, 10)}.json`)) {
      await save({ lastBackupAt: now });
      setMsg('Backup exported.');
    }
  };

  const doImport = async (e) => {
    setErr(null); setMsg(null);
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    let data;
    try { data = parseImport(await file.text()); } catch (ex) { setErr(ex.message); return; }
    const summary = `${data.sessions.length} workouts, ${data.templates.length} templates`;
    if (!confirm(`This replaces all current data with the backup (${summary}). Continue?`)) return;
    try {
      await actions.replaceAll(data);
      setMsg(`Imported ${summary}.`);
    } catch (ex) {
      setErr(`Import failed, nothing was changed: ${ex.message ?? ex}`);
    }
  };

  return html`<div class="screen">
    <${Header} title="Settings" />
    <h2>Colour</h2>
    <div class="swatches" role="radiogroup" aria-label="Colour">
      ${THEMES.map((t, i) => html`<button type="button" role="radio" aria-checked=${current.id === t.id} aria-label=${t.name}
        class="swatch ${current.id === t.id ? 'on' : ''}" style=${`--sw-bg:${t.bg};--sw-accent:${t.accent};--sw-on:${t.onAccent}`}
        onClick=${() => save({ theme: t.id })}><span>${i + 1}</span></button>`)}
    </div>
    <div class="swatch-name">${current.name}</div>
    <h2>Training</h2>
    <${Card}>
      <label class="field"><span>Bodyweight (lb) — used for bodyweight exercises</span>
        <${CommitNumber} label="Bodyweight" step=${0.5} value=${settings.bodyweight} placeholder="e.g. 180" allowEmpty min=${1} max=${1000}
          onCommit=${v => save({ bodyweight: v === null ? null : clamp(v, 0, 1000) })} />
      </label>
      <label class="field"><span>Bar weight (lb) — for the plate calculator</span>
        <${CommitNumber} label="Bar weight" step=${2.5} value=${settings.barWeight ?? DEFAULT_BAR} min=${0} max=${200}
          onCommit=${v => save({ barWeight: clamp(v, 0, 200) })} />
      </label>
      <label class="field"><span>Deload weight (% of last cycle, 50–95)</span>
        <${CommitNumber} label="Deload weight percent" value=${settings.deloadWeightPct} min=${50} max=${95}
          onCommit=${v => save({ deloadWeightPct: clamp(Math.round(v), 50, 95) })} />
      </label>
      <div class="field"><span class="muted">Deload sets (fraction of last cycle's sets)</span>
        <div class="segs" style="margin-top:4px">${FRACTIONS.map(f => html`
          <button class=${Math.abs(settings.deloadSetFraction - f.value) < 1e-6 ? 'on' : ''} onClick=${() => save({ deloadSetFraction: f.value })}>${f.label}</button>`)}
        </div>
      </div>
      <label class="row">
        <input type="checkbox" checked=${settings.rpeEnabled} onChange=${e => save({ rpeEnabled: e.currentTarget.checked })} />
        <span class="grow">Show effort (RPE) box on each set</span>
      </label>
    <//>

    <h2>Backup</h2>
    <${Card}>
      <div class="muted">Last backup: ${settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleString() : 'never'}</div>
      <p class="muted">Your data lives only on this phone. Export regularly and keep the file somewhere safe (Files, iCloud Drive).</p>
      <${Button} class="block" onClick=${doExport}>Export backup<//>
      <label class="btn ghost block" style="margin-top:10px">Import backup…
        <input type="file" accept="application/json,.json" style="display:none" onChange=${doImport} />
      </label>
      ${msg && html`<div class="muted" style="margin-top:8px">${msg}</div>`}
      ${err && html`<div class="error">${err}</div>`}
    <//>
  </div>`;
}
