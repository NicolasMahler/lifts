import { html, render, useState } from '../vendor/preact-htm.js';
import { DataProvider, useData } from './data/store.js';
import { requestPersist } from './data/db.js';
import { createProgram } from './core/program.js';
import { TabBar, Header } from './ui/components.js';
import { TemplatesScreen } from './ui/templates.js';
import { TodayScreen } from './ui/today.js';
import { WorkoutScreen } from './ui/workout.js';
import { ProgressScreen } from './ui/progress.js';
import { SettingsScreen } from './ui/settings.js';
import { HistoryScreen } from './ui/history.js';

const Placeholder = ({ name }) => html`<div class="screen"><${Header} title=${name} /><p class="muted">Coming soon.</p></div>`;

function Shell() {
  const { actions } = useData();
  const [tab, setTab] = useState('Today');
  const [openTemplateId, setOpenTemplateId] = useState(null);
  const [workoutId, setWorkoutId] = useState(null);

  const goTab = (t) => { setOpenTemplateId(null); setWorkoutId(null); setTab(t); };
  const startProgram = async (t) => { await actions.saveProgram(createProgram(t, new Date().toISOString())); goTab('Today'); };

  let screen;
  if (workoutId) screen = html`<${WorkoutScreen} sessionId=${workoutId} onFinish=${() => goTab('Today')} onBack=${() => goTab('Today')} />`;
  else if (tab === 'Today') screen = html`<${TodayScreen} onStartWorkout=${setWorkoutId} onGoSettings=${() => goTab('Settings')}
    onEditTemplate=${(id) => { setOpenTemplateId(id); setTab('Templates'); }} />`;
  else if (tab === 'Templates') screen = html`<${TemplatesScreen} key=${openTemplateId ?? 'list'} openTemplateId=${openTemplateId} onStartProgram=${startProgram} />`;
  else if (tab === 'Progress') screen = html`<${ProgressScreen} />`;
  else if (tab === 'History') screen = html`<${HistoryScreen} />`;
  else if (tab === 'Settings') screen = html`<${SettingsScreen} />`;
  else screen = html`<${Placeholder} name=${tab} />`;

  return html`<main class="app">
    <div class="content">${screen}</div>
    <${TabBar} tab=${workoutId ? null : tab} onTab=${goTab} />
  </main>`;
}

const App = () => html`<${DataProvider}><${Shell} /><//>`;

render(html`<${App} />`, document.getElementById('root'));

requestPersist();
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
