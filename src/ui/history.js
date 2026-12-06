// History: completed sessions grouped by program, then cycle. Spec §13.
import { html, useState, useEffect, useRef } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { sessionVolume } from '../core/calc.js';
import { Header, fmt, ScreenSwap, fmtDay } from './components.js';
import { displayName } from '../core/equipment.js';
import { SessionEditor } from './workout.js';
import { WorkoutSummary } from './summary.js';
import { useEdgeSwipeBack } from './edgeBack.js';
import { isDeloadCycle, dayNameOf } from '../core/program.js';
import { workoutLength, fmtLength } from '../core/session.js';
import { monthGrid, dayKey, addMonths } from '../core/calendar.js';

const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

// List of past workouts. Opening one shows its summary; Edit workout opens the editor. Each step
// slides in (ScreenSwap); back (link or a swipe from the left edge) goes one step back.
export function HistoryScreen() {
  const { sessions } = useData();
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(false);
  const open = openId && sessions.some(s => s.id === openId);
  const openSession = (id) => { setEditing(false); setOpenId(id); };
  const back = () => (editing ? setEditing(false) : setOpenId(null));
  const backRef = useRef(null);
  useEdgeSwipeBack(backRef, back, !!open);
  const k = !open ? 'list' : editing ? `e:${openId}` : `s:${openId}`;
  return html`<${ScreenSwap} k=${k} depth=${!open ? 0 : editing ? 2 : 1}>
    ${!open ? html`<${HistoryList} onOpen=${openSession} />`
      : editing ? html`<div ref=${backRef}><${SessionEditor} sessionId=${openId} mode="edit" backLabel="‹ Summary"
          onBack=${() => setEditing(false)} /></div>`
      : html`<div ref=${backRef}><${WorkoutSummary} sessionId=${openId} history=${true}
          onDone=${() => setOpenId(null)} onEdit=${() => setEditing(true)} /></div>`}
  <//>`;
}

function HistoryList({ onOpen: setOpenId }) {
  const { sessions, programs, exercisesById } = useData();
  // A day tapped in the calendar: its workout scrolls into view and lights up for a moment.
  const [flash, setFlash] = useState(null);
  useEffect(() => {
    if (!flash) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(`s-${flash.id}`)?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    const t = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(t);
  }, [flash]);

  const done = sessions.filter(s => !s.inProgress);
  if (!done.length) return html`<div class="screen"><${Header} title="History" /><div class="empty">No workouts logged yet.</div></div>`;

  const progById = Object.fromEntries(programs.map(p => [p.id, p]));
  const nameOf = (s) => dayNameOf(progById[s.programId], s.dayId) ?? 'Workout';
  const groups = [...new Set(done.map(s => s.programId))]
    .map(id => ({ program: progById[id], sessions: done.filter(s => s.programId === id).sort(byDateDesc) }))
    .sort((a, b) => byDateDesc(a.sessions[0], b.sessions[0]));

  return html`<div class="screen">
    <${Header} title="History" />
    <${MonthCalendar} sessions=${done} restDays=${restDates(programs)} nameOf=${nameOf} onPick=${(id) => setFlash({ id, n: Date.now() })} />
    ${groups.map(({ program, sessions: list }) => {
      const cycles = [...new Set(list.map(s => s.cycle))].sort((a, b) => b - a);
      const dayName = (s) => dayNameOf(program, s.dayId) ?? 'Workout';
      return html`<div>
        <h2>${program?.name ?? 'Deleted program'} <span class="muted" style="font-weight:400">· started ${program ? fmtDay(program.startedAt) : ''}</span></h2>
        ${cycles.map(c => html`<div class="card">
          <div class="muted">Cycle ${c}${program && isDeloadCycle(program, c) ? html` <span class="pill deload">Deload</span>` : ''}</div>
          ${list.filter(s => s.cycle === c).map(s => html`<div class="list-row tap ${flash?.id === s.id ? 'flash' : ''}" key=${flash?.id === s.id ? `${s.id}:${flash.n}` : s.id} id=${`s-${s.id}`} onClick=${() => setOpenId(s.id)}>
            <div class="grow"><div>${dayName(s)}${s.isDeload ? html`<span class="pill deload">Deload</span>` : ''}</div>
              <div class="muted">${lengthOf(s)}${fmtDay(s.date)} · ${s.entries.map(e => (exercisesById[e.exerciseId] ? displayName(exercisesById[e.exerciseId], exercisesById) : 'Unknown')).join(', ') || 'nothing logged'}</div></div>
            <span class="muted">${fmt(sessionVolume(s, exercisesById))} lb ›</span>
          </div>`)}
        </div>`)}
      </div>`;
    })}
  </div>`;
}

const lengthOf = (s) => {
  const min = workoutLength(s);
  return min == null ? '' : html`<b class="len">${fmtLength(min)}</b> · `;
};

// Rest days marked done on Today (logged with a date since st-v52).
const restDates = (programs) => programs.flatMap(p => p.dayLog.filter(l => l.outcome === 'rest' && l.at).map(l => l.at));

const monthName = ({ year, month }) => new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const monthIndex = ({ year, month }) => year * 12 + month;
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// Month grid above the list: a dot on each day with a workout; tapping one jumps to it in the list.
// Rest days get a grey dot (nothing to open).
// Opens on the month of the latest workout (never on an empty month); goes from the first
// workout's month to this one.
function MonthCalendar({ sessions, restDays = [], nameOf, onPick }) {
  const today = new Date();
  const thisMonth = { year: today.getFullYear(), month: today.getMonth() };
  const sorted = [...sessions].sort(byDateDesc);
  const latest = new Date(sorted[0].date);
  const [shown, setShown] = useState({ year: latest.getFullYear(), month: latest.getMonth() });
  const byDay = {};
  for (const s of sorted) (byDay[dayKey(s.date)] ??= []).push(s);
  const first = new Date(sessions.reduce((a, s) => (s.date < a ? s.date : a), sessions[0].date));
  const canBack = monthIndex(shown) > first.getFullYear() * 12 + first.getMonth();
  const canFwd = monthIndex(shown) < monthIndex(thisMonth);
  const todayKey = dayKey(today);
  const rest = new Set(restDays.map(dayKey));

  return html`<div class="cal">
    <div class="cal-head">
      <button class="cal-nav" aria-label="Previous month" disabled=${!canBack} onClick=${() => setShown(addMonths(shown, -1))}>‹</button>
      <b aria-live="polite">${monthName(shown)}</b>
      <button class="cal-nav" aria-label="Next month" disabled=${!canFwd} onClick=${() => setShown(addMonths(shown, 1))}>›</button>
    </div>
    <div class="cal-grid">
      ${DOW.map(d => html`<span class="cal-dow" aria-hidden="true">${d}</span>`)}
      ${monthGrid(shown.year, shown.month).map((d) => {
        if (d == null) return html`<span></span>`;
        const key = dayKey(new Date(shown.year, shown.month, d));
        const list = byDay[key];
        const cls = `cal-day ${key === todayKey ? 'today' : ''}`;
        return list
          ? html`<button class=${cls} aria-label=${`${list.map(nameOf).join(' and ')}, ${fmtDay(list[0].date)}`} onClick=${() => onPick(list[0].id)}>${d}<i></i></button>`
          : rest.has(key) ? html`<span class="${cls} rest" aria-label=${`Rest day, ${fmtDay(new Date(shown.year, shown.month, d).toISOString())}`}>${d}<i></i></span>`
          : html`<span class=${cls}>${d}</span>`;
      })}
    </div>
  </div>`;
}
