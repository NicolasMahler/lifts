import { html, render, useState } from '../vendor/preact-htm.js';
import { DataProvider } from './data/store.js';
import { TabBar, Header } from './ui/components.js';

const Placeholder = ({ name }) => html`<div class="screen"><${Header} title=${name} /><p class="muted">Coming soon.</p></div>`;

function App() {
  const [tab, setTab] = useState('Today');
  return html`<${DataProvider}>
    <main class="app">
      <div class="content"><${Placeholder} name=${tab} /></div>
      <${TabBar} tab=${tab} onTab=${setTab} />
    </main>
  <//>`;
}

render(html`<${App} />`, document.getElementById('root'));
