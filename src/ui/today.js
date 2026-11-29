// Today screen. Spec §11, §13 (cards: backup reminder → cycle strip → next up).
import { html, useState } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { createProgram, nextUp, advance, skip, swap, cycleOrder, endProgram } from '../core/program.js';
import { buildSession } from '../core/session.js';
import { Card, Button, Header, Sheet } from './components.js';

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
  return html`<${Card}><div class="row">
    <span class="grow muted">💾 ${days === null ? 'No backup yet' : `Last backup ${days} days ago`}</span>
    <button class="btn link" onClick=${onGoSettings}>Export now</button>
  </div><//>`;
}

function CycleCard({ program, onEnd }) {
  const { cycle, dayIndex } = program.position;
  const order = cycleOrder(program, cycle);
  const byId = Object.fromEntries(program.days.map(d => [d.id, d]));
  const log = program.dayLog.filter(l => l.cycle === cycle);
  const isDeload = cycle === program.cycleCount;
  return html`<${Card}>
    <div class="row"><span class="grow muted">${program.name} · Cycle ${cycle} of ${program.cycleCount}${isDeload ? html` <span class="pill deload">Deload</span>` : ''}</span>
      <button class="btn link" onClick=${onEnd}>End</button></div>
    <div class="dots">${order.map((id, i) => {
      const entry = log.find(l => l.dayIndex === i);
      const cls = entry ? (entry.outcome === 'skipped' ? 'skipped' : 'done') : i === dayIndex ? 'next' : '';
      return html`<span class=${cls}></span>`;
    })}</div>
    <div class="muted" style="margin-top:6px">${order.map((id, i) => html`${i ? ' · ' : ''}${i === dayIndex ? html`<b style="color:var(--text)">${byId[id]?.name}</b>` : byId[id]?.name}`)}</div>
  <//>`;
}

function NextUpCard({ program, onStartWorkout }) {
  const { actions, templates, sessions, settings, inProgressSession } = useData();
  const [swapOpen, setSwapOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const next = nextUp(program);
  const order = cycleOrder(program, next.cycle);
  const byId = Object.fromEntries(program.days.map(d => [d.id, d]));
  const later = order.slice(next.dayIndex + 1).map(id => byId[id]);
  const resumable = inProgressSession?.programId === program.id ? inProgressSession : null;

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

  return html`<${Card}>
    <div class="muted">Next up</div>
    <h3 style="font-size:24px">${next.day.name}${next.isDeload ? html`<span class="pill deload">Deload</span>` : ''}</h3>
    ${next.day.isRest
      ? html`<div class="muted">Rest day</div>
          <${Button} class="block" onClick=${() => actions.saveProgram(advance(program, 'rest', nowIso()))}>Done<//>`
      : html`<div class="muted">${next.day.exercises.length} exercises</div>
          <${Button} class="block" onClick=${start}>${resumable ? 'Resume workout' : 'Start workout'}<//>`}
    <div class="row" style="margin-top:8px">
      <${Button} kind="ghost" class="grow" disabled=${!!resumable} onClick=${() => actions.saveProgram(skip(program, nowIso()))}>Skip<//>
      <${Button} kind="ghost" class="grow" disabled=${!!resumable || !later.length} onClick=${() => setSwapOpen(true)}>Swap<//>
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
  <//>`;
}

function StartList({ title, onStart }) {
  const { templates } = useData();
  return html`<${Card}>
    <h3>${title}</h3>
    ${templates.length === 0 && html`<p class="muted">Create a template in the Templates tab first.</p>`}
    ${templates.map(t => html`<div class="list-row">
      <div class="grow">${t.name}<div class="muted">${t.cycleCount} cycles · ${t.days.length} days</div></div>
      <${Button} class="sm" onClick=${() => onStart(t)}>Start<//>
    </div>`)}
  <//>`;
}

export function TodayScreen({ onStartWorkout, onGoSettings, onEditTemplate }) {
  const { programs, activeProgram, templates, actions, inProgressSession } = useData();
  const [choosing, setChoosing] = useState(false);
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
    body = html`<${CycleCard} program=${activeProgram} onEnd=${endProgramNow} /><${NextUpCard} program=${activeProgram} onStartWorkout=${onStartWorkout} />`;
  } else {
    const last = [...programs].sort((a, b) => (a.finishedAt ?? '') < (b.finishedAt ?? '') ? 1 : -1)[0];
    const lastTemplate = last && templates.find(t => t.id === last.templateId);
    body = last && !choosing
      ? html`<${Card}>
          <div class="muted">${last.name}</div><h3 style="font-size:24px">Program complete</h3>
          ${lastTemplate && html`<${Button} class="block" onClick=${() => startProgram(lastTemplate)}>Repeat this template<//>`}
          <${Button} kind="ghost" class="block" onClick=${() => setChoosing(true)}>Start a different template<//>
          ${lastTemplate && html`<${Button} kind="ghost" class="block" onClick=${() => onEditTemplate(lastTemplate.id)}>Edit template<//>`}
        <//>`
      : html`<${StartList} title=${last ? 'Choose a template' : 'No program running'} onStart=${startProgram} />`;
  }

  return html`<div class="screen">
    <${Header} title="Today" />
    <${BackupReminder} onGoSettings=${onGoSettings} />
    ${body}
  </div>`;
}
