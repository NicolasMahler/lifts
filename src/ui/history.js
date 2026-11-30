// History: completed sessions grouped by program, then cycle. Spec §13.
import { html, useState } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { sessionVolume } from '../core/calc.js';
import { Header, fmt, ScreenSwap } from './components.js';
import { displayName } from '../core/equipment.js';
import { SessionEditor } from './workout.js';
import { isDeloadCycle } from '../core/program.js';

const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

// List of past workouts; opening one slides it in (ScreenSwap), back slides the list back.
export function HistoryScreen() {
  const { sessions } = useData();
  const [openId, setOpenId] = useState(null);
  const open = openId && sessions.some(s => s.id === openId);
  return html`<${ScreenSwap} k=${open ? `s:${openId}` : 'list'} depth=${open ? 1 : 0}>
    ${open
      ? html`<${SessionEditor} sessionId=${openId} mode="edit" onBack=${() => setOpenId(null)} onFinish=${() => setOpenId(null)} />`
      : html`<${HistoryList} onOpen=${setOpenId} />`}
  <//>`;
}

function HistoryList({ onOpen: setOpenId }) {
  const { sessions, programs, exercisesById } = useData();

  const done = sessions.filter(s => !s.inProgress);
  if (!done.length) return html`<div class="screen"><${Header} title="History" /><div class="empty">No workouts logged yet.</div></div>`;

  const progById = Object.fromEntries(programs.map(p => [p.id, p]));
  const groups = [...new Set(done.map(s => s.programId))]
    .map(id => ({ program: progById[id], sessions: done.filter(s => s.programId === id).sort(byDateDesc) }))
    .sort((a, b) => byDateDesc(a.sessions[0], b.sessions[0]));

  return html`<div class="screen">
    <${Header} title="History" />
    ${groups.map(({ program, sessions: list }) => {
      const cycles = [...new Set(list.map(s => s.cycle))].sort((a, b) => b - a);
      const dayName = (s) => program?.days.find(d => d.id === s.dayId)?.name ?? 'Workout';
      return html`<div>
        <h2>${program?.name ?? 'Deleted program'} <span class="muted" style="font-weight:400">· started ${program ? fmtDate(program.startedAt) : ''}</span></h2>
        ${cycles.map(c => html`<div class="card">
          <div class="muted">Cycle ${c}${program && isDeloadCycle(program, c) ? html` <span class="pill deload">Deload</span>` : ''}</div>
          ${list.filter(s => s.cycle === c).map(s => html`<div class="list-row tap" onClick=${() => setOpenId(s.id)}>
            <div class="grow"><div>${dayName(s)}${s.isDeload ? html`<span class="pill deload">Deload</span>` : ''}</div>
              <div class="muted">${fmtDate(s.date)} · ${s.entries.map(e => (exercisesById[e.exerciseId] ? displayName(exercisesById[e.exerciseId]) : 'Unknown')).join(', ') || 'nothing logged'}</div></div>
            <span class="muted">${fmt(sessionVolume(s, exercisesById))} lb ›</span>
          </div>`)}
        </div>`)}
      </div>`;
    })}
  </div>`;
}
