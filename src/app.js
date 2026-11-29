import { html, render, useState } from '../vendor/preact-htm.js';
import { DataProvider } from './data/store.js';
import { TabBar, Header } from './ui/components.js';
import { TemplatesScreen } from './ui/templates.js';

const Placeholder = ({ name }) => html`<div class="screen"><${Header} title=${name} /><p class="muted">Coming soon.</p></div>`;

function Screen({ tab }) {
  if (tab === 'Templates') return html`<${TemplatesScreen} onStartProgram=${() => alert('Program start comes in the next step')} />`;
  return html`<${Placeholder} name=${tab} />`;
}

function App() {
  const [tab, setTab] = useState('Today');
  return html`<${DataProvider}>
    <main class="app">
      <div class="content"><${Screen} tab=${tab} /></div>
      <${TabBar} tab=${tab} onTab=${setTab} />
    </main>
  <//>`;
}

render(html`<${App} />`, document.getElementById('root'));
