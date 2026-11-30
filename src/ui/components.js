// Shared UI building blocks.
import { html, useState, useRef, useLayoutEffect, useEffect } from '../../vendor/preact-htm.js';
import { dropdownPlacement } from './placement.js';

// Custom dropdown: tapping the field opens a card just below it (or above, near the
// bottom of the screen). options: strings or { value, label }.
export function Dropdown({ value, options, onChange, label, class: cls = '' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const fieldRef = useRef(null);
  const listRef = useRef(null);
  const items = options.map(o => (typeof o === 'string' ? { value: o, label: o } : o));
  const current = items.find(o => o.value === value);

  // Measure once the list exists, then place it and scroll the current choice into view.
  useLayoutEffect(() => {
    if (!open || !fieldRef.current || !listRef.current) return;
    const r = fieldRef.current.getBoundingClientRect();
    const tabbar = document.querySelector('.tabbar')?.getBoundingClientRect().height ?? 0;
    const p = dropdownPlacement({ top: r.top, bottom: r.bottom }, listRef.current.scrollHeight,
      { viewportHeight: window.innerHeight, bottomInset: tabbar });
    setPos({ ...p, left: r.left, width: r.width });
  }, [open]);
  useLayoutEffect(() => {
    if (open && pos) listRef.current?.querySelector('.dd-opt.on')?.scrollIntoView({ block: 'nearest' });
  }, [open, pos]);

  // Close on Escape, and on scroll/resize (the card is pinned to where the field was).
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    // Scrolling the card's own list is fine; scrolling the page behind it closes it.
    const onScroll = (e) => { if (!listRef.current?.contains(e.target)) close(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const pick = (v) => { setOpen(false); setPos(null); if (v !== value) onChange(v); };
  const style = pos
    ? `top:${pos.top}px;left:${pos.left}px;width:${pos.width}px;max-height:${pos.maxHeight}px`
    : 'visibility:hidden;top:0;left:0';

  return html`<div class="dd ${cls}">
    <button type="button" class="dd-field ${open ? 'open' : ''}" ref=${fieldRef} aria-label=${label}
      aria-haspopup="listbox" aria-expanded=${open} onClick=${() => { setPos(null); setOpen(o => !o); }}>
      <span class="dd-value">${current?.label ?? ''}</span><svg class="dd-chev" aria-hidden="true" viewBox="0 0 12 8" width="12" height="8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    ${open && html`<div class="dd-backdrop" onClick=${() => setOpen(false)}></div>
      <div class="dd-card ${pos?.side ?? ''}" role="listbox" aria-label=${label} ref=${listRef} style=${style}>
        ${items.map(o => html`<button type="button" role="option" aria-selected=${o.value === value}
          class="dd-opt ${o.value === value ? 'on' : ''}" onClick=${() => pick(o.value)}>
          <span>${o.label}</span>${o.value === value && html`<span class="dd-check">✓</span>`}
        </button>`)}
      </div>`}
  </div>`;
}

export const TABS = ['Today', 'History', 'Progress', 'Templates', 'Settings'];

export function TabBar({ tab, onTab }) {
  return html`<nav class="tabbar">
    ${TABS.map(t => html`<button class=${t === tab ? 'on' : ''} onClick=${() => onTab(t)}>${t}</button>`)}
  </nav>`;
}

// class "tall": fixed height (doesn't shrink as content changes); put a .sheet-scroll inside.
export function Sheet({ open, onClose, children, class: cls = '' }) {
  if (!open) return null;
  return html`<div class="sheet-wrap">
    <div class="dim" onClick=${onClose}></div>
    <div class="sheet ${cls}" role="dialog">${children}</div>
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
