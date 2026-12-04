// Today screen. Spec §11, §13 (cards: backup reminder → cycle strip → next up).
import { html, useState } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { createProgram, nextUp, advance, skip, swap, cycleOrder, endProgram } from '../core/program.js';
import { buildSession } from '../core/session.js';
import { Card, Button, Header, Sheet, ScreenSwap } from './components.js';
import { ProgramEditor } from './templates.js';

const DAY_MS = 86400000;
const nowIso = () => new Date().toISOString();

const SWAP_SCOPES = [
  { scope: 'cycle', label: 'This cycle only', sub: 'Order goes back to normal next cycle' },
  { scope: 'program', label: 'Rest of this program', sub: 'New order for every remaining cycle' },
  { scope: 'template', label: 'Update template too', sub: 'Also changes future programs' },
];

function BackupReminder({ onGoSettings }) {
  const { settings, sessions } = useData();
  if (!sessions.some(s => !s.inProgress)) return null;
  const last = settings.lastBackupAt ? new Date(settings.lastBackupAt) : null;
  const days = last ? Math.floor((Date.now() - last) / DAY_MS) : null;
  if (days !== null && days <= 14) return null;
  return html`<div class="today-backup">
    <span>${days === null ? 'No backup yet' : `Last backup ${days} days ago`}</span>
    <button class="btn link" onClick=${onGoSettings}>Export</button>
  </div>`;
}

// Days since this day was last finished in this program, or null.
function daysSinceDay(program, sessions, dayId) {
  const last = sessions
    .filter(s => s.programId === program.id && s.dayId === dayId && !s.inProgress)
    .reduce((a, s) => (!a || s.date > a ? s.date : a), null);
  return last ? Math.floor((Date.now() - new Date(last)) / DAY_MS) : null;
}

function ProgramToday({ program, onStartWorkout, onEnd, onEdit }) {
  const { actions, templates, sessions, settings, inProgressSession } = useData();
  const [swapOpen, setSwapOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const next = nextUp(program);
  const order = cycleOrder(program, next.cycle);
  const byId = Object.fromEntries(program.days.map(d => [d.id, d]));
  const later = order.slice(next.dayIndex + 1).map(id => byId[id]);
  const resumable = inProgressSession?.programId === program.id ? inProgressSession : null;
  const log = program.dayLog.filter(l => l.cycle === next.cycle);
  const totalPositions = program.cycleCount * program.days.length;
  const pct = Math.min(100, Math.round((program.dayLog.length / totalPositions) * 100));
  const since = next.day.isRest ? null : daysSinceDay(program, sessions, next.day.id);

  const start = async () => {
    if (resumable) return onStartWorkout(resumable.id);
    const s = await actions.saveSession(buildSession({ program, next, sessions, settings, now: nowIso() }));
    onStartWorkout(s.id);
  };
  const doSwap = async (scope) => {
    const template = templates.find(t => t.id === program.templateId) ?? { days: [] };
    const res = swap(program, template, target.id, scope);
    await actions.saveProgram(res.program);
    if (scope === 'template' && res.template !== template && template.id) await actions.saveTemplate(res.template);
    setTarget(null); setSwapOpen(false);
  };

  return html`<div class="today">
    <div class="today-head">
      <span class="label-sm">${program.name} — Cycle ${next.cycle} / ${program.cycleCount}${next.isDeload ? ' · Deload' : ''}</span>
      <button class="btn link" onClick=${onEnd}>End</button>
    </div>
    <div class="label-sm" style="margin-top:14px">${resumable ? 'In progress' : 'Next'}</div>
    <div class="today-day">${next.day.name}<span class="acc">.</span></div>
    ${!next.day.isRest && html`<div class="today-stats">
      <div><span class="label-sm">Lifts</span><b>${next.day.exercises.length}</b></div>
      <div><span class="label-sm">Last</span><b>${since === null ? '—' : `${since}d`}</b></div>
      <div><span class="label-sm">Program</span><b>${pct}%</b></div>
    </div>`}
    <ol class="today-seq">${order.map((id, i) => {
      const entry = log.find(l => l.dayIndex === i);
      const cls = entry ? (entry.outcome === 'skipped' ? 'skipped' : 'done') : i === next.dayIndex ? 'now' : '';
      return html`<li class=${cls}><span>${String(i + 1).padStart(2, '0')}</span> ${byId[id]?.name ?? 'Removed day'}${i === next.dayIndex ? ' ←' : ''}</li>`;
    })}</ol>
    ${next.day.isRest
      ? html`<${Button} class="block" onClick=${() => actions.saveProgram(advance(program, 'rest', nowIso()))}>Rest day done<//>`
      : html`<${Button} class="block" onClick=${start}>${resumable ? 'Resume workout' : 'Start workout'}<//>`}
    <div class="today-minor">
      <button class="btn link" disabled=${!!resumable} onClick=${() => actions.saveProgram(skip(program, nowIso()))}>Skip</button>
      <button class="btn link" disabled=${!!resumable || !later.length} onClick=${() => setSwapOpen(true)}>Swap</button>
    </div>
    <div class="today-minor">
      <button class="btn link" disabled=${!!resumable} onClick=${onEdit}>Edit this program</button>
    </div>
    <${Sheet} open=${swapOpen} onClose=${() => { setSwapOpen(false); setTarget(null); }}>
      ${!target
        ? html`<div class="title">Swap ${next.day.name} with…</div>
            ${later.map(d => html`<button class="opt" onClick=${() => setTarget(d)}><b>${d.name}</b></button>`)}`
        : html`<div class="title">Swap ${next.day.name} with ${target.name}?</div>
            <div class="muted">${target.name} becomes next up.</div>
            ${SWAP_SCOPES.map(o => html`<button class="opt" onClick=${() => doSwap(o.scope)}><b>${o.label}</b><span class="muted">${o.sub}</span></button>`)}`}
      <${Button} kind="ghost" class="block" onClick=${() => { setSwapOpen(false); setTarget(null); }}>Cancel<//>
    <//>
  </div>`;
}

function StartList({ title, onStart }) {
  const { templates } = useData();
  return html`<${Card}>
    <h3>${title}</h3>
    ${templates.length === 0 && html`<p class="muted">Create a template in the Templates tab first.</p>`}
    ${templates.map(t => html`<div class="list-row">
      <div class="grow">${t.name}<div class="muted">${t.cycleCount} cycles${t.deload === false ? ' · no deload' : ''} · ${t.days.length} days</div></div>
      <${Button} class="sm" onClick=${() => onStart(t)}>Start<//>
    </div>`)}
  <//>`;
}

export function TodayScreen({ onStartWorkout, onGoSettings, onEditTemplate }) {
  const { programs, activeProgram, templates, actions, inProgressSession } = useData();
  const [choosing, setChoosing] = useState(false);
  const [editing, setEditing] = useState(false);
  const startProgram = (t) => actions.saveProgram(createProgram(t, nowIso())).then(() => setChoosing(false));
  const endProgramNow = async () => {
    const live = inProgressSession?.programId === activeProgram.id ? inProgressSession : null;
    const ticked = live ? live.entries.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0) : 0;
    const extra = !live ? '' : ticked
      ? ` The workout in progress (${ticked} ticked sets) will be finished and saved.`
      : ' The workout in progress has nothing ticked and will be discarded.';
    if (!confirm(`End "${activeProgram.name}" now? Your logged workouts stay in History.${extra}`)) return;
    const res = endProgram(activeProgram, live, nowIso());
    if (res.keepSession) await actions.saveSession(res.keepSession);
    if (res.dropSessionId) await actions.deleteSession(res.dropSessionId);
    await actions.saveProgram(res.program);
  };

  let body;
  if (activeProgram) {
    if (editing) {
      return html`<${ScreenSwap} k="edit" depth=${1}><${ProgramEditor} program=${activeProgram} onDone=${() => setEditing(false)} /><//>`;
    }
    body = html`<${ProgramToday} program=${activeProgram} onStartWorkout=${onStartWorkout} onEnd=${endProgramNow} onEdit=${() => setEditing(true)} />`;
  } else {
    const last = [...programs].sort((a, b) => (a.finishedAt ?? '') < (b.finishedAt ?? '') ? 1 : -1)[0];
    const lastTemplate = last && templates.find(t => t.id === last.templateId);
    body = last && !choosing
      ? html`<${Card}>
          <div class="label-sm">${last.name}</div><div class="today-day" style="font-size:40px">Complete<span class="acc">.</span></div>
          ${lastTemplate && html`<${Button} class="block" onClick=${() => startProgram(lastTemplate)}>Repeat this template<//>`}
          <${Button} kind="ghost" class="block" onClick=${() => setChoosing(true)}>Start a different template<//>
          ${lastTemplate && html`<${Button} kind="ghost" class="block" onClick=${() => onEditTemplate(lastTemplate.id)}>Edit template<//>`}
        <//>`
      : html`<${StartList} title=${last ? 'Choose a template' : 'No program running'} onStart=${startProgram} />`;
  }

  return html`<${ScreenSwap} k="today" depth=${0}><div class="screen">
    <${BackupReminder} onGoSettings=${onGoSettings} />
    ${!activeProgram && html`<${Header} title="Today" />`}
    ${body}
  </div><//>`;
}
