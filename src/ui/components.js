// Shared UI building blocks.
import { html } from '../../vendor/preact-htm.js';

export const TABS = ['Today', 'History', 'Progress', 'Templates', 'Settings'];

export function TabBar({ tab, onTab }) {
  return html`<nav class="tabbar">
    ${TABS.map(t => html`<button class=${t === tab ? 'on' : ''} onClick=${() => onTab(t)}>${t}</button>`)}
  </nav>`;
}

export function Sheet({ open, onClose, children }) {
  if (!open) return null;
  return html`<div class="sheet-wrap">
    <div class="dim" onClick=${onClose}></div>
    <div class="sheet" role="dialog">${children}</div>
  </div>`;
}

export const Card = ({ children, class: cls = '' }) => html`<div class="card ${cls}">${children}</div>`;

export function Button({ kind = 'primary', disabled, onClick, children, class: cls = '' }) {
  return html`<button class="btn ${kind} ${cls}" disabled=${disabled} onClick=${onClick}>${children}</button>`;
}

// Value is a number or null. Empty input → null. Placeholder shows grey "ghost" values.
export function NumberInput({ value, placeholder, step = 1, onChange, label, class: cls = '' }) {
  return html`<input class="num ${cls}" type="number" inputmode="decimal" step=${step} min="0"
    aria-label=${label} placeholder=${placeholder ?? ''}
    value=${value ?? ''}
    onInput=${e => { const v = e.currentTarget.value; onChange(v === '' ? null : Number(v)); }} />`;
}

export function Stepper({ value, min, max, onChange, label }) {
  return html`<div class="stepper" aria-label=${label}>
    <button class="btn ghost sm" disabled=${value <= min} onClick=${() => onChange(Math.max(min, value - 1))}>−</button>
    <span class="stepper-val">${value}</span>
    <button class="btn ghost sm" disabled=${value >= max} onClick=${() => onChange(Math.min(max, value + 1))}>+</button>
  </div>`;
}

export const Header = ({ eyebrow, title, children }) => html`<header class="top">
  ${eyebrow && html`<div class="eyebrow">${eyebrow}</div>`}
  <h1>${title}</h1>
  ${children}
</header>`;

export const fmt = (n) => Math.round(n).toLocaleString('en-US');
