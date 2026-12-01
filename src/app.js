import { html, render, useState, useEffect } from '../vendor/preact-htm.js';
import { DataProvider, useData } from './data/store.js';
import { requestPersist } from './data/db.js';
import { createProgram } from './core/program.js';
import { TabBar, Header, ScreenSwap } from './ui/components.js';
import { TemplatesScreen } from './ui/templates.js';
import { TodayScreen } from './ui/today.js';
import { WorkoutScreen } from './ui/workout.js';
import { WorkoutSummary } from './ui/summary.js';
import { ProgressScreen } from './ui/progress.js';
import { SettingsScreen } from './ui/settings.js';
import { fitScreenHeight } from './ui/viewport.js';
import { HistoryScreen } from './ui/history.js';
import { themeById, themeVars } from './core/themes.js';
import { UpdateBanner, watchForUpdates } from './ui/update.js';

// Applies a palette to <html> and the status bar. The id is remembered locally so the next
// launch paints in the right colours before IndexedDB has loaded.
export function applyTheme(id) {
  const t = themeById(id);
  for (const [k, v] of Object.entries(themeVars(t))) document.documentElement.style.setProperty(k, v);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.bg);
  try { localStorage.setItem('theme', t.id); } catch {}
  return t.id;
}
try { applyTheme(localStorage.getItem('theme')); } catch { applyTheme(undefined); }

const Placeholder = ({ name }) => html`<div class="screen"><${Header} title=${name} /><p class="muted">Coming soon.</p></div>`;

function Shell() {
  const { actions, settings } = useData();
  const [tab, setTab] = useState('Today');
  useEffect(() => { applyTheme(settings.theme); }, [settings.theme]);
  const [openTemplateId, setOpenTemplateId] = useState(null);
  const [workoutId, setWorkoutId] = useState(null);
  const [summaryId, setSummaryId] = useState(null); // the workout just finished, until Back to Today

  const goTab = (t) => { setOpenTemplateId(null); setWorkoutId(null); setSummaryId(null); setTab(t); };
  const startProgram = async (t) => { await actions.saveProgram(createProgram(t, new Date().toISOString())); goTab('Today'); };

  let screen;
  if (workoutId) screen = html`<${WorkoutScreen} sessionId=${workoutId} onFinish=${() => { setSummaryId(workoutId); setWorkoutId(null); setTab('Today'); }} onBack=${() => goTab('Today')} />`;
  else if (summaryId) screen = html`<${WorkoutSummary} sessionId=${summaryId} onDone=${() => goTab('Today')} />`;
  else if (tab === 'Today') screen = html`<${TodayScreen} onStartWorkout=${setWorkoutId} onGoSettings=${() => goTab('Settings')}
    onEditTemplate=${(id) => { setOpenTemplateId(id); setTab('Templates'); }} />`;
  else if (tab === 'Templates') screen = html`<${TemplatesScreen} key=${openTemplateId ?? 'list'} openTemplateId=${openTemplateId} onStartProgram=${startProgram} />`;
  else if (tab === 'Progress') screen = html`<${ProgressScreen} />`;
  else if (tab === 'History') screen = html`<${HistoryScreen} />`;
  else if (tab === 'Settings') screen = html`<${SettingsScreen} />`;
  else screen = html`<${Placeholder} name=${tab} />`;

  // Screen identity for ScreenSwap: a workout, or Today's "Edit template", is one level deeper.
  const editingFromToday = tab === 'Templates' && openTemplateId;
  const navKey = workoutId ? `w:${workoutId}` : summaryId ? `sum:${summaryId}` : editingFromToday ? `t:Templates:${openTemplateId}` : `t:${tab}`;
  const navDepth = workoutId || summaryId || editingFromToday ? 1 : 0;

  return html`<main class="app">
    <${UpdateBanner} />
    <div class="content"><${ScreenSwap} k=${navKey} depth=${navDepth}>${screen}<//></div>
    <${TabBar} tab=${workoutId ? null : tab} onTab=${goTab} />
  </main>`;
}

const App = () => html`<${DataProvider}><${Shell} /><//>`;

fitScreenHeight();
// iOS Safari only shows :active (pressed) styles when the page listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });
render(html`<${App} />`, document.getElementById('root'));

requestPersist();
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').then(watchForUpdates).catch(() => {});
}
