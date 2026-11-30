// Progress charts. Spec §13. Uses global `Chart` from vendor/chart.umd.js.
import { html, useState, useMemo, useRef, useEffect } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { exerciseSeries, muscleSeries, workoutSeries, exercisesWithData, musclesWithData, exerciseMetrics } from '../core/stats.js';
import { Header, fmt, Dropdown } from './components.js';
import { themeById, themeVars } from '../core/themes.js';
import { displayName } from '../core/equipment.js';

// Chart colours come straight from the theme data (not the page's CSS), so a chart redrawn
// in the same render as a theme switch already uses the new palette.
const themeColours = (id) => {
  const vars = themeVars(themeById(id));
  const v = (n) => vars[n];
  return { line: v('--fg'), deload: v('--muted'), best: v('--accent'), grid: v('--faint'), text: v('--muted'), bg: v('--bg') };
};
const shortDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// points: [{ label, value, isDeload, isBest }]
function ChartView({ type, points, unit }) {
  const { settings } = useData();
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || typeof Chart === 'undefined') return;
    const C = themeColours(settings.theme);
    const color = (p, base) => (p.isBest ? C.best : p.isDeload ? 'transparent' : base);
    const chart = new Chart(ref.current, {
      type,
      data: {
        labels: points.map(p => p.label),
        datasets: [{
          data: points.map(p => p.value),
          borderColor: type === 'bar' ? points.map(p => (p.isDeload ? C.deload : C.line)) : C.line,
          backgroundColor: type === 'bar' ? points.map(p => (p.isDeload ? 'transparent' : C.line)) : points.map(p => color(p, C.line)),
          borderWidth: type === 'bar' ? points.map(p => (p.isDeload ? 2 : 0)) : 2.5,
          borderDash: [],
          pointRadius: points.map(p => (p.isBest ? 6 : 4)),
          pointBorderColor: points.map(p => (p.isBest ? C.best : p.isDeload ? C.deload : C.line)),
          pointBorderWidth: points.map(p => (p.isDeload ? 2 : 1)),
          pointStyle: points.map(p => (p.isDeload ? 'rectRot' : 'circle')),
          spanGaps: true,
          tension: 0.2,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (c) => `${fmt(c.parsed.y)} ${unit}${points[c.dataIndex].isDeload ? ' (deload)' : ''}` } },
        },
        scales: {
          x: {
            ticks: type === 'bar'
              ? { color: C.text, maxRotation: 60, minRotation: 45, autoSkip: true, maxTicksLimit: 12, font: { size: 10 } }
              : { color: C.text, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 },
            grid: { display: false },
          },
          y: { ticks: { color: C.text }, grid: { color: C.grid }, beginAtZero: type === 'bar' },
        },
      },
    });
    return () => chart.destroy();
  }, [type, points, unit, settings.theme]);
  return html`<div class="chart-box"><canvas ref=${ref}></canvas></div>`;
}

const Legend = () => html`<div class="muted" style="margin-top:8px;font-size:12px">◇ hollow = deload · <span class="acc">●</span> = all-time best</div>`;
const Empty = () => html`<div class="empty">Log a few workouts to see progress</div>`;
const Segs = ({ options, value, onChange }) => html`<div class="segs">
  ${options.map(o => html`<button class=${o === value ? 'on' : ''} onClick=${() => onChange(o)}>${o}</button>`)}
</div>`;

function ExerciseView() {
  const { sessions, exercises, exercisesById } = useData();
  const withHistory = useMemo(() => exercisesWithData(sessions, exercises), [sessions, exercises]);
  const [id, setId] = useState(null);
  const [picked, setMetric] = useState('Est. 1RM');
  const exId = id && withHistory.some(e => e.id === id) ? id : withHistory[0]?.id;
  const series = useMemo(() => (exId ? exerciseSeries(sessions, exId, exercisesById) : []), [sessions, exId, exercisesById]);
  // Only offer measures this exercise has values for; fall back if the chosen one has none.
  const LABELS = { e1rm: 'Est. 1RM', topWeight: 'Top weight', volume: 'Volume' };
  const available = exerciseMetrics(series).map(k => LABELS[k]);
  const metric = available.includes(picked) ? picked : available[0];
  const key = { 'Est. 1RM': 'e1rm', 'Top weight': 'topWeight', Volume: 'volume' }[metric];
  const points = useMemo(() => {
    const vals = series.filter(p => !p.isDeload && p[key] != null).map(p => p[key]);
    const best = vals.length ? Math.max(...vals) : null;
    let flagged = false;
    return series.map(p => {
      const isBest = !flagged && !p.isDeload && p[key] === best && (flagged = true);
      return { label: shortDate(p.date), value: p[key], isDeload: p.isDeload, isBest };
    });
  }, [series, key]);
  if (!withHistory.length) return html`<${Empty} />`;
  const latest = [...series].reverse().find(p => !p.isDeload && p.e1rm != null);
  const bestE1rm = Math.max(...series.filter(p => !p.isDeload && p.e1rm != null).map(p => p.e1rm), 0);

  return html`<div class="card">
    <${Dropdown} label="Exercise" value=${exId} options=${withHistory.map(e => ({ value: e.id, label: displayName(e) }))} onChange=${setId} />
    ${latest && html`<div class="muted" style="margin-top:8px">Est. 1RM · <b style="color:var(--text)">${fmt(latest.e1rm)} lb</b>
      ${latest.e1rm === bestE1rm && series.filter(p => !p.isDeload && p.e1rm != null).length > 1 ? html`<span class="pill pr">Best</span>` : ''}</div>`}
    ${!available.includes('Est. 1RM') && html`<div class="muted" style="margin-top:8px">Est. 1RM needs sets of 12 reps or fewer, so it isn't shown for this exercise.</div>`}
    <${ChartView} type="line" points=${points} unit="lb" />
    <${Segs} options=${available} value=${metric} onChange=${setMetric} />
    <${Legend} />
  </div>`;
}

function MuscleView() {
  const { sessions, programs, exercisesById } = useData();
  const options = useMemo(() => musclesWithData(sessions, exercisesById), [sessions, exercisesById]);
  const [picked, setMuscle] = useState(null);
  const muscle = picked && options.includes(picked) ? picked : options[0];
  const series = useMemo(() => (muscle ? muscleSeries(sessions, programs, exercisesById, muscle) : []), [sessions, programs, exercisesById, muscle]);
  // Repeated template names: add the program's start date so labels stay distinct.
  const points = useMemo(() => {
    const names = programs.reduce((m, p) => ((m[p.name] = (m[p.name] ?? 0) + 1), m), {});
    const byId = Object.fromEntries(programs.map(p => [p.id, p]));
    return series.map(p => {
      const prog = byId[p.programId];
      const label = names[prog.name] > 1 ? `${p.label} (${shortDate(prog.startedAt)})` : p.label;
      return { label, value: p.volume, isDeload: p.isDeload, isBest: false };
    });
  }, [series, programs]);
  if (!options.length) return html`<${Empty} />`;
  return html`<div class="card">
    <${Dropdown} label="Muscle" value=${muscle} options=${options} onChange=${setMuscle} />
    <div class="muted" style="margin-top:8px">Volume per cycle (primary 100%, secondary 50%)</div>
    ${series.length ? html`<${ChartView} type="bar" points=${points} unit="lb" />` : html`<${Empty} />`}
  </div>`;
}

function WorkoutView() {
  const { sessions, exercisesById } = useData();
  const series = useMemo(() => workoutSeries(sessions, exercisesById).filter(p => p.volume > 0), [sessions, exercisesById]);
  const points = useMemo(() => series.map(p => ({ label: shortDate(p.date), value: p.volume, isDeload: p.isDeload, isBest: false })), [series]);
  if (!series.length) return html`<${Empty} />`;
  return html`<div class="card">
    <div class="muted">Volume per workout</div>
    <${ChartView} type="line" points=${points} unit="lb" />
    <${Legend} />
  </div>`;
}

export function ProgressScreen() {
  const [view, setView] = useState('Exercise');
  return html`<div class="screen">
    <${Header} title="Progress" />
    <${Segs} options=${['Exercise', 'Muscle', 'Workout']} value=${view} onChange=${setView} />
    ${view === 'Exercise' ? html`<${ExerciseView} />` : view === 'Muscle' ? html`<${MuscleView} />` : html`<${WorkoutView} />`}
  </div>`;
}
